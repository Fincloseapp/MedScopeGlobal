#!/usr/bin/env node
/**
 * Register redakce.vialongevita.com in Resend and upsert SPF, DKIM, DMARC,
 * and reply MX into the Cloudflare zone. Idempotent. Reads secrets from the environment.
 *
 *   RESEND_API_KEY
 *   CLOUDFLARE_API_TOKEN
 *   CLOUDFLARE_ZONE_ID
 *
 * Dry run (no writes): node scripts/setup-resend-domain.js --dry-run
 * Missing tokens: the script exits without calling the APIs.
 */
"use strict";

const DOMAIN = "redakce" + "." + "vialongevita.com";
const ZONE_DOMAIN = "vialongevita.com";
const DRY = process.argv.includes("--dry-run");

function need(name) {
  const value = String(process.env[name] || "").trim();
  return value;
}

async function main() {
  const resendKey = need("RESEND_API_KEY");
  const cfToken = need("CLOUDFLARE_API_TOKEN");
  const zoneId = need("CLOUDFLARE_ZONE_ID");
  if (!resendKey || !cfToken || !zoneId) {
    console.log(
      "setup-resend-domain: missing RESEND_API_KEY, CLOUDFLARE_API_TOKEN, or CLOUDFLARE_ZONE_ID. No DNS change was made."
    );
    return;
  }

  const domain = await ensureResendDomain(resendKey);
  const records = recordsFromResend(domain);
  records.push(dmarcRecord(records));
  records.push(...(await replyMxRecords(cfToken, zoneId, records)));
  for (const record of records) {
    if (!record) continue;
    await upsertCloudflare(cfToken, zoneId, record);
  }
  const verified = domain.status || domain.data?.status || "unknown";
  console.log(`setup-resend-domain: ${DRY ? "dry-run" : "applied"} ${records.filter(Boolean).length} records for ${DOMAIN}. Resend status: ${verified}.`);
}

async function ensureResendDomain(key) {
  const list = await resend(key, "GET", "/domains");
  const rows = list.data || list || [];
  const found = (Array.isArray(rows) ? rows : []).find((row) => row.name === DOMAIN);
  if (found) {
    return resend(key, "GET", `/domains/${found.id}`);
  }
  if (DRY) {
    console.log(`dry-run: would create Resend domain ${DOMAIN}`);
    return { records: [] };
  }
  const created = await resend(key, "POST", "/domains", { name: DOMAIN });
  return created.id ? resend(key, "GET", `/domains/${created.id}`) : created;
}

function recordsFromResend(domain) {
  const rows = domain.records || domain.data?.records || [];
  return rows
    .map((row) => {
      const type = String(row.type || row.record || "").toUpperCase();
      if (!["TXT", "CNAME", "MX"].includes(type)) return null;
      return {
        type,
        name: String(row.name || row.host || DOMAIN).replace(/\.$/, ""),
        content: String(row.value || row.content || "").replace(/\.$/, ""),
        priority: row.priority,
        purpose: String(row.record || row.name || type),
      };
    })
    .filter((row) => row && row.content);
}

function dmarcRecord(existing) {
  const has = existing.some((row) => row && /_dmarc/i.test(row.name) && row.type === "TXT");
  if (has) return null;
  return {
    type: "TXT",
    name: `_dmarc.${DOMAIN}`,
    content: `v=DMARC1; p=none; rua=mailto:info@${ZONE_DOMAIN}`,
    purpose: "DMARC",
  };
}

async function upsertCloudflare(token, zoneId, record) {
  const name = normalizeName(record.name);
  const query = new URLSearchParams({ type: record.type, name });
  const listed = await cloudflare(token, "GET", `/zones/${zoneId}/dns_records?${query}`);
  const current = (listed.result || []).find((row) => row.type === record.type && row.name === name);
  if (record.purpose === "DMARC" && current) {
    console.log(`unchanged existing DMARC ${name}`);
    return;
  }
  let content = record.content;
  if (record.type === "TXT" && /spf1/i.test(content) && current && /spf1/i.test(current.content)) {
    content = mergeSpf(current.content, content);
  }
  const payload = {
    type: record.type,
    name,
    content,
    ttl: 3600,
  };
  if (record.type === "MX" && record.priority) payload.priority = Number(record.priority);
  if (current && current.content === content) {
    console.log(`unchanged ${record.type} ${name}`);
    return;
  }
  const verb = current ? "PATCH" : "POST";
  const path = current
    ? `/zones/${zoneId}/dns_records/${current.id}`
    : `/zones/${zoneId}/dns_records`;
  console.log(`${DRY ? "dry-run" : verb} ${record.type} ${name} (${record.purpose})`);
  if (!DRY) await cloudflare(token, verb, path, payload);
}

function mergeSpf(current, incoming) {
  const includes = new Set();
  const grab = (value) => {
    for (const match of String(value).matchAll(/include:([^\s]+)/gi)) includes.add(match[1]);
  };
  grab(current);
  grab(incoming);
  const mechanisms = [...includes].map((host) => `include:${host}`).join(" ");
  const all = /-\s*all/i.test(current) ? "-all" : "~all";
  return `v=spf1 ${mechanisms} ${all}`.replace(/\s+/g, " ").trim();
}

async function replyMxRecords(token, zoneId, existing) {
  const hasMx = existing.some((row) => row && row.type === "MX" && normalizeName(row.name) === DOMAIN);
  if (hasMx) return [];
  const listed = await cloudflare(token, "GET", `/zones/${zoneId}/dns_records?type=MX&name=${ZONE_DOMAIN}`);
  return (listed.result || [])
    .filter((row) => row.type === "MX" && /mx\.cloudflare\.net$/i.test(String(row.content || "").replace(/\.$/, "")))
    .map((row) => ({
      type: "MX",
      name: DOMAIN,
      content: String(row.content || "").replace(/\.$/, ""),
      priority: row.priority,
      purpose: "Email Routing reply MX",
    }));
}

function normalizeName(name) {
  const clean = String(name || "").trim().replace(/\.$/, "");
  if (clean === "@" || clean === "") return DOMAIN;
  if (clean.endsWith(ZONE_DOMAIN)) return clean;
  return `${clean}.${DOMAIN}`;
}

async function resend(key, method, path, body) {
  const res = await fetch(`https://api.resend.com${path}`, {
    method,
    headers: {
      authorization: `Bearer ${key}`,
      "content-type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(`Resend ${method} ${path} failed: ${res.status} ${JSON.stringify(json).slice(0, 300)}`);
  }
  return json;
}

async function cloudflare(token, method, path, body) {
  const res = await fetch(`https://api.cloudflare.com/client/v4${path}`, {
    method,
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.success === false) {
    throw new Error(`Cloudflare ${method} ${path} failed: ${res.status} ${JSON.stringify(json.errors || json).slice(0, 300)}`);
  }
  return json;
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
