/**
 * ViaLongeVita growth engine.
 * Own Worker + D1 + cron. Public pages never call it during render.
 * Cron prepares drafts. Immediate send is Mon–Fri 08:00–16:30 Europe/Prague.
 * Queued mail leaves the next weekday after 08:30.
 */
import {
  VLV_FROM,
  VLV_REPLY_TO,
  assertFollowupCopy,
  assertInquiryCopy,
  assertPresendInquiry,
  assertReplyTo,
  PIPELINE_STATES,
  businessDaysBetween,
  calendarDaysBetween,
  derivePipeline,
  followupDraft,
  inFollowupCronWindow,
  czechCount,
  inImmediateSendWindow,
  inQueuedSendWindow,
  radarSendSentence,
  inquiryDraft,
  offerDraft,
  pipelineLabel,
  replyDraft,
  valueDraft,
  assertNudgeCopy,
  parseFromHeader,
  parseTiers,
  pragueDate,
  randomSendGapMs,
  sanitizeEmail,
  socialDraftsForProject,
  SOCIAL_KIND_LABELS,
  warmupCap,
  SENDER_EMAIL,
} from "./policy.mjs";
import { lookupAresQuery } from "./ares.mjs";
import { extractPlainText, isWatchedMailbox, mailboxOf } from "./inbound.mjs";
import { BURN_TOPIC_CHIPS, BURN_TOPIC_PLACEHOLDER, VLV_TOPIC_PLACEHOLDER, countArticleMentions, defaultMetricoolBlogId, nextBurnChip, normalizeVideoInput, parseMagazineRss, parseNetworks, postVideoWebhook, queueScenario, strongestProtocol, videoFactoryHelp, videoScenarioText, withMentions, VIDEO_NETWORKS } from "./video.mjs";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/$/, "") || "/";
    try {
      await ensureSchema(env);
      const pwa = await pwaAsset(request, env, path);
      if (pwa) return withNoIndex(pwa, path);
      if (path === "/health") {
        return Response.json({ ok: true, service: "vialongevita-growth" });
      }
      if (path === "/api/articles" && request.method === "POST") {
        return ingestArticle(request, env);
      }
      if (path === "/api/video-factory/queue" && request.method === "GET") {
        return videoFactoryQueue(request, env);
      }
      if (path === "/api/leads/lookup-ares" && (request.method === "GET" || request.method === "POST")) {
        if (!(await authorized(request, env))) {
          return Response.json({ ok: false, error: "unauthorized" }, { status: 401 });
        }
        return lookupAresEndpoint(request, url);
      }
      if (path === "/growth-cockpit/login" && request.method === "POST") {
        return login(request, env);
      }
      if (path === "/growth-cockpit/logout" && request.method === "POST") {
        return logout();
      }
      if (!(await authorized(request, env))) {
        return withNoIndex(loginPage(url, String(env.ADMIN_SECRET || "") ? "" : "Kokpit zůstává zamčený, dokud redakce nenastaví přístup."), path);
      }
      if (path === "/growth-cockpit" && request.method === "GET") {
        return withNoIndex(await cockpit(env, url), path);
      }
      if (path === "/growth-cockpit/projects" && request.method === "POST") {
        return createProject(request, env, url);
      }
      if (path === "/growth-cockpit/leads/save" && request.method === "POST") {
        return saveLead(request, env, url);
      }
      if (path === "/growth-cockpit/drafts/approve-bulk" && request.method === "POST") {
        return approveBulk(request, env, url);
      }
      if (path === "/growth-cockpit/video" && request.method === "POST") {
        return createVideoScenario(request, env, url);
      }
      if (path === "/growth-cockpit/video/auto" && request.method === "POST") {
        return autoVideoScenario(request, env, url);
      }
      if (path === "/growth-cockpit/video/approve" && request.method === "POST") {
        return approveVideoScenario(request, env, url);
      }
      if (path === "/growth-cockpit/prepare" && request.method === "POST") {
        const projectId = formProject(url, await request.formData());
        const made = await prepareDrafts(env, projectId);
        return redirect(url, projectId, `Připraveno konceptů: ${made}.`);
      }
      if (path === "/growth-cockpit/drafts/edit" && request.method === "POST") {
        return editDraft(request, env, url);
      }
      if (path === "/growth-cockpit/drafts/approve" && request.method === "POST") {
        return approveDraft(request, env, url);
      }
      if (path === "/growth-cockpit/drafts/reject" && request.method === "POST") {
        return rejectDraft(request, env, url);
      }
      if (path === "/growth-cockpit/drafts/pause" && request.method === "POST") {
        return pauseDraft(request, env, url);
      }
      if (path === "/growth-cockpit/drafts/delete" && request.method === "POST") {
        return deleteDraft(request, env, url);
      }
      if (path === "/growth-cockpit/metricool.csv" && request.method === "GET") {
        return metricoolCsv(env, url);
      }
      if (path === "/growth-cockpit/replies" && request.method === "POST") {
        return recordReply(request, env, url);
      }
      if (path === "/growth-cockpit/leads/card" && request.method === "POST") {
        return saveLeadCard(request, env, url);
      }
      return new Response("Nenalezeno.", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Chyba.";
      return new Response(message, { status: 400, headers: { "content-type": "text/plain; charset=utf-8" } });
    }
  },

  async scheduled(event, env, ctx) {
    const now = new Date(event?.scheduledTime || Date.now());
    ctx.waitUntil(runCron(env, now));
  },

  async email(message, env) {
    await handleInboundEmail(message, env);
  },
};

async function runCron(env, now) {
  if (!env.DB) return { ok: false, error: "D1 chybí" };
  await ensureSchema(env);
  const projects = await env.DB.prepare("SELECT id FROM projects").all();
  const summary = [];
  for (const project of projects.results || []) {
    const prepared = await prepareDrafts(env, project.id);
    let followups = 0;
    let closed = 0;
    if (inFollowupCronWindow(now)) {
      followups = await prepareFollowups(env, project.id, now);
      closed = await closeSilentLeads(env, project.id, now);
    }
    let sent = 0;
    if (inQueuedSendWindow(now)) sent = await sendApproved(env, project.id, now);
    summary.push({ project: project.id, prepared, followups, closed, sent, window: inQueuedSendWindow(now) });
  }
  return { ok: true, summary };
}

async function prepareDrafts(env, projectId) {
  const project = await env.DB.prepare("SELECT * FROM projects WHERE id = ?").bind(projectId).first();
  if (!project) return 0;
  const tiers = parseTiers(project.pricing_tiers_json);
  const leads = await env.DB.prepare("SELECT * FROM leads WHERE project_id = ?").bind(projectId).all();
  let made = 0;
  for (const lead of leads.results || []) {
    if (!lead.email) continue;
    const existing = await env.DB.prepare(
      "SELECT step FROM outbox_drafts WHERE project_id = ? AND lead_id = ?"
    ).bind(projectId, lead.id).all();
    const steps = new Set((existing.results || []).map((row) => Number(row.step)));
    if (!steps.has(1)) {
      const draft = inquiryDraft(lead);
      await insertDraft(env, projectId, lead.id, draft);
      made += 1;
    }
    if ((lead.positive_reply_at || lead.status === "replied") && !steps.has(2)) {
      const draft = valueDraft(lead);
      await insertDraft(env, projectId, lead.id, draft);
      made += 1;
    }
    if (lead.positive_reply_at && !steps.has(3)) {
      const draft = offerDraft(lead, tiers);
      await insertDraft(env, projectId, lead.id, draft);
      made += 1;
    }
  }
  return made;
}

async function insertDraft(env, projectId, leadId, draft) {
  if (draft.step === 1) assertPresendInquiry(draft.body_text);
  else if (draft.step === 4 || draft.step === 5) assertNudgeCopy(draft.body_text);
  else assertFollowupCopy(draft.body_text, draft.body_html);
  await env.DB.prepare(
    `INSERT OR IGNORE INTO outbox_drafts (id, project_id, lead_id, step, subject, body_text, body_html, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'draft')`
  ).bind(crypto.randomUUID(), projectId, leadId, draft.step, draft.subject, draft.body_text, draft.body_html || null).run();
}

async function sendApproved(env, projectId, now) {
  const project = await env.DB.prepare("SELECT * FROM projects WHERE id = ?").bind(projectId).first();
  if (!project) return 0;
  const cap = warmupCap(project.warmup_start_date, now, project.daily_limit);
  const today = pragueDate(now);
  const usedRow = await env.DB.prepare(
    "SELECT COUNT(*) AS n FROM outbox_drafts WHERE project_id = ? AND status = 'sent' AND sent_on = ?"
  ).bind(projectId, today).first();
  let room = cap - Number(usedRow?.n || 0);
  if (room <= 0) return 0;
  const queue = await env.DB.prepare(
    `SELECT d.*, l.email AS lead_email, l.organization
     FROM outbox_drafts d
     JOIN leads l ON l.id = d.lead_id
     WHERE d.project_id = ? AND d.status = 'approved'
     ORDER BY d.step ASC, d.created_at ASC
     LIMIT ?`
  ).bind(projectId, room).all();
  let sent = 0;
  for (const draft of queue.results || []) {
    if (room <= 0) break;
    let result;
    try {
      if (Number(draft.step) === 1) {
        assertPresendInquiry(draft.body_text);
      } else if (Number(draft.step) === 4 || Number(draft.step) === 5) {
        assertNudgeCopy(draft.body_text);
      } else {
        const lead = await env.DB.prepare("SELECT positive_reply_at, status FROM leads WHERE id = ?").bind(draft.lead_id).first();
        if (!lead?.positive_reply_at && lead?.status !== "replied") continue;
        assertFollowupCopy(draft.body_text, draft.body_html);
      }
      result = await deliverMail(env, project, draft);
    } catch (error) {
      result = { ok: false, error: error instanceof Error ? error.message : "odeslání selhalo" };
    }
    if (!result.ok) {
      await env.DB.prepare(
        "UPDATE outbox_drafts SET last_error = ? WHERE id = ?"
      ).bind(String(result.error || "odeslání selhalo").slice(0, 300), draft.id).run();
      continue;
    }
    const sentAt = new Date().toISOString();
    await env.DB.prepare(
      "UPDATE outbox_drafts SET status = 'sent', sent_at = ?, sent_on = ?, last_error = NULL WHERE id = ?"
    ).bind(sentAt, today, draft.id).run();
    await env.DB.prepare(
      "UPDATE leads SET pipeline = CASE WHEN pipeline IN ('vyjednavani','uzavreny_kontrakt','uzavreno','odpovedeli') THEN pipeline ELSE 'odeslano' END, last_outbound_at = ? WHERE id = ?"
    ).bind(sentAt, draft.lead_id).run();
    await insertThread(env, projectId, draft.lead_id, "sent", draft.subject, draft.body_text, sentAt);
    sent += 1;
    room -= 1;
    if (room > 0 && (queue.results || []).length > sent) {
      await new Promise((resolve) => setTimeout(resolve, randomSendGapMs()));
    }
  }
  return sent;
}

async function deliverMail(env, project, draft) {
  const from = parseFromHeader(VLV_FROM);
  const replyTo = parseFromHeader(SENDER_EMAIL);
  const to = sanitizeEmail(draft.lead_email);
  const step = Number(draft.step);
  if (step === 1) {
    try {
      assertPresendInquiry(draft.body_text);
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : "První dopis neprošel kontrolou." };
    }
  }
  if (step > 1 && step < 4 && !draft.body_html) {
    return { ok: false, error: "Druhý a třetí dopis potřebují HTML s logem." };
  }
  const key = String(env.RESEND_API_KEY || "").trim();
  if (!key) return { ok: false, error: "Chybí RESEND_API_KEY. Koncept zůstává schválený." };
  const payload = {
    from: from.header,
    to: [to],
    reply_to: replyTo.email,
    subject: draft.subject,
    text: draft.body_text,
  };
  if (draft.body_html) payload.html = draft.body_html;
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      authorization: `Bearer ${key}`,
      "content-type": "application/json",
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const detail = await res.text();
    return { ok: false, error: `Resend ${res.status}: ${detail.slice(0, 180)}` };
  }
  return { ok: true };
}

async function adminBearerOk(request, env) {
  const expected = String(env.ADMIN_SECRET || "");
  if (!expected) return false;
  const header = String(request.headers.get("authorization") || "");
  const token = header.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : "";
  return Boolean(token) && timingSafeEqual(token, expected);
}

async function videoFactoryQueue(request, env) {
  if (!(await adminBearerOk(request, env))) {
    return Response.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  if (!env.DB) return Response.json({ ok: false, error: "D1 chybí" }, { status: 500 });
  const rows = (await env.DB.prepare(
    `SELECT * FROM video_scenarios
     WHERE project_id IN ('vialongevita', 'burnorwish') AND status = 'approved'
     ORDER BY created_at ASC`
  ).all()).results || [];
  return Response.json({
    ok: true,
    mode: "pull",
    scenarios: rows.map((row) => queueScenario(row)),
  });
}

async function ingestArticle(request, env) {
  if (!(await bearerOk(request, env))) {
    return Response.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  if (!env.DB) return Response.json({ ok: false, error: "D1 chybí" }, { status: 500 });
  const body = await request.json().catch(() => null);
  const projectId = String(body?.project_id || "vialongevita");
  const slug = String(body?.slug || "").trim();
  const title = String(body?.title || "").trim();
  if (!slug || !title) return Response.json({ ok: false, error: "slug a titulek jsou povinné" }, { status: 400 });
  const project = await env.DB.prepare("SELECT id FROM projects WHERE id = ?").bind(projectId).first();
  if (!project) return Response.json({ ok: false, error: "neznámý projekt" }, { status: 404 });
  let inserted = 0;
  for (const draft of socialDraftsForProject(projectId, { slug, title, rubrika: body?.rubrika || "" })) {
    const result = await env.DB.prepare(
      `INSERT OR IGNORE INTO social_drafts (id, project_id, article_slug, article_title, kind, body_text, status)
       VALUES (?, ?, ?, ?, ?, ?, 'draft')`
    ).bind(crypto.randomUUID(), projectId, draft.article_slug || slug, draft.article_title || title, draft.kind, draft.body_text).run();
    if (Number(result.meta?.changes || 0) > 0) inserted += 1;
  }
  const video = await saveVideoScenario(env, {
    project_id: projectId,
    topic: title,
    article_slug: slug,
    article_url: projectId === "burnorwish" ? "burnorwish.com" : `https://vialongevita.com/cs/article/${slug}`,
    style: "rychly_tip",
    length_s: projectId === "burnorwish" ? 60 : 30,
    voice: projectId === "burnorwish" ? "calm English voice" : "klidný ženský hlas",
    platform: "tiktok",
  });
  return Response.json({ ok: true, inserted, video });
}

async function login(request, env) {
  const form = await request.formData();
  const given = String(form.get("secret") || "");
  const expected = String(env.ADMIN_SECRET || "");
  if (!expected || !timingSafeEqual(given, expected)) {
    return loginPage(new URL(request.url), "Heslo nesedí.");
  }
  const token = await sessionToken(expected);
  return new Response(null, {
    status: 303,
    headers: {
      location: "/growth-cockpit",
      "set-cookie": `growth_cockpit=${token}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=2592000`,
    },
  });
}

function logout() {
  return new Response(null, {
    status: 303,
    headers: {
      location: "/growth-cockpit",
      "set-cookie": "growth_cockpit=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0",
    },
  });
}

async function createProject(request, env, url) {
  const form = await request.formData();
  const id = String(form.get("id") || "").trim().toLowerCase();
  if (!/^[a-z0-9-]{2,40}$/.test(id)) throw new Error("ID projektu: malá písmena, čísla, pomlčka.");
  const from = parseFromHeader(String(form.get("outreach_from") || ""));
  const reply = parseFromHeader(String(form.get("reply_to") || "")).header;
  const tiers = String(form.get("pricing_tiers_json") || "[]");
  JSON.parse(tiers);
  const audience = String(form.get("audience") || "").slice(0, 400);
  const offer = String(form.get("offer") || form.get("tone_and_offer_prompt") || "").slice(0, 2000);
  await env.DB.prepare(
    `INSERT INTO projects (id, name, domain, outreach_from, reply_to, tone_and_offer_prompt, pricing_tiers_json, daily_limit, warmup_start_date, audience)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(
    id,
    String(form.get("name") || id).slice(0, 120),
    String(form.get("domain") || "").slice(0, 120),
    from.header,
    reply,
    offer,
    tiers,
    Math.min(25, Math.max(1, Number(form.get("daily_limit") || 5))),
    String(form.get("warmup_start_date") || pragueDate(new Date())).slice(0, 10),
    audience
  ).run();
  return redirect(url, id, "Projekt je založený.", "projekty");
}

async function editDraft(request, env, url) {
  const form = await request.formData();
  const projectId = formProject(url, form);
  const id = String(form.get("id") || "");
  const kind = String(form.get("kind") || "email");
  const subject = String(form.get("subject") || "").slice(0, 200);
  const body = String(form.get("body_text") || "").slice(0, 8000);
  if (kind === "social") {
    await env.DB.prepare(
      "UPDATE social_drafts SET body_text = ? WHERE id = ? AND project_id = ? AND status = 'draft'"
    ).bind(body, id, projectId).run();
  } else {
    const row = await env.DB.prepare(
      "SELECT step, status, body_html FROM outbox_drafts WHERE id = ? AND project_id = ?"
    ).bind(id, projectId).first();
    if (!row || row.status === "sent") throw new Error("Odeslaný dopis už nelze měnit.");
    if (Number(row.step) === 1) {
      assertPresendInquiry(body);
      if (/https?:\/\//i.test(subject) || /Třešňová|Orlová|MedScopeGlobal|krátký čas|v zařízení|texty drží/i.test(subject)) {
        throw new Error("Předmět prvního dopisu neprošel kontrolou.");
      }
    }
    else if (Number(row.step) === 4 || Number(row.step) === 5) assertNudgeCopy(body);
    else if (row.body_html) assertFollowupCopy(body, row.body_html);
    await env.DB.prepare(
      "UPDATE outbox_drafts SET subject = ?, body_text = ? WHERE id = ? AND project_id = ?"
    ).bind(subject, body, id, projectId).run();
  }
  return redirect(url, projectId, "Koncept je upravený.");
}

async function approveDraft(request, env, url) {
  const form = await request.formData();
  const projectId = formProject(url, form);
  const id = String(form.get("id") || "");
  const kind = String(form.get("kind") || "email");
  if (kind === "social") {
    await env.DB.prepare(
      "UPDATE social_drafts SET status = 'approved' WHERE id = ? AND project_id = ? AND status = 'draft'"
    ).bind(id, projectId).run();
    return redirect(url, projectId, "Příspěvek je schválený. Cron ho sám nepublikuje.");
  }
  const now = new Date();
  const draft = await env.DB.prepare(
    `SELECT d.*, l.email AS lead_email, l.positive_reply_at
     FROM outbox_drafts d JOIN leads l ON l.id = d.lead_id
     WHERE d.id = ? AND d.project_id = ?`
  ).bind(id, projectId).first();
  if (!draft) throw new Error("Koncept neexistuje.");
  if (draft.status === "sent") throw new Error("Dopis už odešel.");
  if (draft.status === "rejected") throw new Error("Zamítnutý koncept nelze schválit.");
  if (Number(draft.step) > 1 && Number(draft.step) < 4 && !draft.positive_reply_at) {
    const lead = await env.DB.prepare("SELECT status FROM leads WHERE id = ?").bind(draft.lead_id).first();
    if (lead?.status !== "replied") throw new Error("Další dopis čeká na zaznamenanou odpověď.");
  }
    if (Number(draft.step) === 1) assertPresendInquiry(draft.body_text);
  else if (Number(draft.step) === 4 || Number(draft.step) === 5) assertNudgeCopy(draft.body_text);
  else assertFollowupCopy(draft.body_text, draft.body_html);
  await env.DB.prepare(
    "UPDATE outbox_drafts SET status = 'approved', approved_at = ? WHERE id = ?"
  ).bind(now.toISOString(), id).run();
  await env.DB.prepare(
    "UPDATE leads SET pipeline = CASE WHEN pipeline IN ('odpovedeli','vyjednavani','uzavreny_kontrakt','uzavreno') THEN pipeline ELSE 've_fronte' END WHERE id = ?"
  ).bind(draft.lead_id).run();
  let note = "Schváleno. Večer nebo o víkendu odejde další pracovní den po 8:30.";
  if (inImmediateSendWindow(now)) {
    const sent = await sendApproved(env, projectId, now);
    note = sent > 0 ? "Schváleno a odesláno." : "Schváleno. Dnešní strop nebo Resend teď odeslání zastavily — cron to zopakuje v okně.";
  }
  return redirect(url, projectId, note);
}

async function rejectDraft(request, env, url) {
  const form = await request.formData();
  const projectId = formProject(url, form);
  const id = String(form.get("id") || "");
  const kind = String(form.get("kind") || "email");
  if (kind === "social") {
    await env.DB.prepare(
      "UPDATE social_drafts SET status = 'rejected' WHERE id = ? AND project_id = ? AND status != 'sent'"
    ).bind(id, projectId).run();
  } else {
    await env.DB.prepare(
      "UPDATE outbox_drafts SET status = 'rejected' WHERE id = ? AND project_id = ? AND status != 'sent'"
    ).bind(id, projectId).run();
  }
  return redirect(url, projectId, "Koncept je zamítnutý.");
}

async function pauseDraft(request, env, url) {
  const form = await request.formData();
  const projectId = formProject(url, form);
  const id = String(form.get("id") || "");
  const row = await env.DB.prepare(
    "SELECT status, sent_at FROM outbox_drafts WHERE id = ? AND project_id = ?"
  ).bind(id, projectId).first();
  if (!row || row.status !== "approved" || row.sent_at) {
    throw new Error("Pozastavit lze jen schválený dopis, který ještě neodešel.");
  }
  await env.DB.prepare(
    "UPDATE outbox_drafts SET status = 'draft', approved_at = NULL WHERE id = ? AND project_id = ? AND status = 'approved' AND sent_at IS NULL"
  ).bind(id, projectId).run();
  return redirect(url, projectId, "Dopis je znovu koncept. Neodešel.");
}

async function deleteDraft(request, env, url) {
  const form = await request.formData();
  const projectId = formProject(url, form);
  const id = String(form.get("id") || "");
  const row = await env.DB.prepare(
    "SELECT status, sent_at FROM outbox_drafts WHERE id = ? AND project_id = ?"
  ).bind(id, projectId).first();
  if (!row || row.status !== "draft" || row.sent_at) {
    throw new Error("Smazat lze jen koncept, který ještě nebyl schválený ani odeslaný.");
  }
  await env.DB.prepare(
    "DELETE FROM outbox_drafts WHERE id = ? AND project_id = ? AND status = 'draft' AND sent_at IS NULL"
  ).bind(id, projectId).run();
  return redirect(url, projectId, "Koncept je smazaný. Nic se neodeslalo.");
}

async function metricoolCsv(env, url) {
  const projectId = url.searchParams.get("project") || "vialongevita";
  const rows = (await env.DB.prepare(
    "SELECT * FROM video_scenarios WHERE project_id = ? ORDER BY created_at DESC LIMIT 80"
  ).bind(projectId).all()).results || [];
  const lines = ["blog_id,project_id,network,caption,video_path"];
  for (const row of rows) {
    let networks = [];
    try { networks = parseNetworks(JSON.parse(row.networks_json || "[]")); } catch { networks = parseNetworks(row.platform); }
    if (!networks.length) networks = [row.platform || "tiktok"];
    const caption = String(row.topic || row.scenario_text || "").split("\n")[0].slice(0, 500);
    const videoPath = `video-${String(row.id || "").slice(0, 8)}.mp4`;
    for (const network of networks) {
      lines.push([row.metricool_blog_id || defaultMetricoolBlogId(projectId), projectId, network, caption, videoPath].map(csvCell).join(","));
    }
  }
  return new Response(`${lines.join("\n")}\n`, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": "attachment; filename=\"metricool-cockpit.csv\"",
      "cache-control": "no-store",
      "x-robots-tag": "noindex, nofollow",
    },
  });
}

function csvCell(value) {
  return `"${String(value ?? "").replace(/"/g, "\"\"")}"`;
}

async function handleInboundEmail(message, env) {
  if (!isWatchedMailbox(message.to)) {
    message.setReject("Tato adresa na growth workeru nepřijímá poštu.");
    return;
  }
  if (!env.DB) throw new Error("D1 chybí");
  await ensureSchema(env);
  const raw = await new Response(message.raw).text();
  const fromEmail = mailboxOf(message.from);
  const subject = String(message.headers.get("subject") || "").slice(0, 200);
  const text = extractPlainText(raw) || subject || "Příchozí odpověď bez čitelného textu.";
  const lead = await env.DB.prepare(
    "SELECT * FROM leads WHERE project_id = 'vialongevita' AND lower(email) = ?"
  ).bind(fromEmail).first();
  const receivedAt = new Date().toISOString();
  await env.DB.prepare(
    `INSERT INTO replies (id, project_id, lead_id, from_email, body_text, positive)
     VALUES (?, 'vialongevita', ?, ?, ?, 0)`
  ).bind(crypto.randomUUID(), lead?.id || null, fromEmail || null, text).run();
  if (lead) {
    await insertThread(env, "vialongevita", lead.id, "received", subject, text, receivedAt);
    await env.DB.prepare(
      "UPDATE leads SET status = 'replied', pipeline = CASE WHEN pipeline IN ('vyjednavani','uzavreny_kontrakt','uzavreno') THEN pipeline ELSE 'odpovedeli' END WHERE id = ?"
    ).bind(lead.id).run();
    const existing = await env.DB.prepare(
      "SELECT id FROM outbox_drafts WHERE project_id = 'vialongevita' AND lead_id = ? AND step = 2"
    ).bind(lead.id).first();
    if (!existing) {
      await insertDraft(env, "vialongevita", lead.id, replyDraft(lead, text));
    }
  }
  await notifyOwner(env, {
    fromEmail,
    to: mailboxOf(message.to),
    organization: lead?.organization || "neznámý kontakt",
    subject,
    text,
  });
}

async function notifyOwner(env, note) {
  const owner = String(env.OWNER_NOTIFY_EMAIL || env.ADMIN_NOTIFY_EMAIL || "").trim();
  const key = String(env.RESEND_API_KEY || "").trim();
  if (!owner || !key) return;
  const cockpit = "https://vialongevita-growth.dawe-zegzul.workers.dev/growth-cockpit";
  await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      authorization: `Bearer ${key}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      from: VLV_FROM,
      to: [owner],
      reply_to: SENDER_EMAIL,
      subject: `Odpověď v kokpitu ViaLongeVita — ${note.organization}`,
      text: `Do kokpitu přišla odpověď.\nOd: ${note.fromEmail}\nNa: ${note.to}\nKontakt: ${note.organization}\nPředmět: ${note.subject}\n\n${note.text || ""}\n\nKokpit: ${cockpit}\nKoncept odpovědi čeká na schválení. Nic se samo neodeslalo.`,
    }),
  }).catch(() => null);
}

async function recordReply(request, env, url) {
  const form = await request.formData();
  const projectId = formProject(url, form);
  const leadId = String(form.get("lead_id") || "");
  const text = String(form.get("body_text") || "").trim();
  if (text.length < 2) throw new Error("Doplňte text odpovědi.");
  const positive = String(form.get("positive") || "") === "1";
  const fromEmail = String(form.get("from_email") || "").trim();
  if (fromEmail) assertReplyTo(fromEmail);
  const lead = await env.DB.prepare(
    "SELECT * FROM leads WHERE id = ? AND project_id = ?"
  ).bind(leadId, projectId).first();
  if (!lead) throw new Error("Lead neexistuje.");
  const now = new Date().toISOString();
  await env.DB.prepare(
    `INSERT INTO replies (id, project_id, lead_id, from_email, body_text, positive)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).bind(crypto.randomUUID(), projectId, leadId, fromEmail || null, text.slice(0, 8000), positive ? 1 : 0).run();
  await insertThread(env, projectId, leadId, "received", "", text.slice(0, 8000), now);
  await env.DB.prepare(
    "UPDATE leads SET status = ?, pipeline = ?, positive_reply_at = CASE WHEN ? = 1 THEN COALESCE(positive_reply_at, ?) ELSE positive_reply_at END WHERE id = ?"
  ).bind(positive ? "positive" : "replied", positive ? "vyjednavani" : "odpovedeli", positive ? 1 : 0, now, leadId).run();
  if (positive) await prepareDrafts(env, projectId);
  return redirect(url, projectId, positive ? "Kladná odpověď je zapsaná. Koncept nabídky čeká na schválení." : "Odpověď je zapsaná.");
}

async function saveLeadCard(request, env, url) {
  const form = await request.formData();
  const projectId = formProject(url, form);
  const leadId = String(form.get("lead_id") || "");
  const pipeline = String(form.get("pipeline") || "");
  const note = String(form.get("note") || "").slice(0, 2000);
  const rawValue = String(form.get("contract_value_czk") || "").replace(/\s/g, "");
  const value = rawValue ? Number(rawValue) : null;
  if (!PIPELINE_STATES.some((row) => row[0] === pipeline)) throw new Error("Neznámá fáze.");
  if (rawValue && (!Number.isFinite(value) || value < 0)) throw new Error("Hodnota kontraktu musí být číslo v Kč.");
  const lead = await env.DB.prepare("SELECT id FROM leads WHERE id = ? AND project_id = ?").bind(leadId, projectId).first();
  if (!lead) throw new Error("Lead neexistuje.");
  await env.DB.prepare(
    "UPDATE leads SET pipeline = ?, note = ?, contract_value_czk = ? WHERE id = ?"
  ).bind(pipeline, note, value, leadId).run();
  return redirect(url, projectId, "Karta leadu je uložená.");
}

async function cockpit(env, url) {
  if (!env.DB) {
    return html("Růst", "<p>D1 binding DB není připojený. Založte databázi growth-crm-db a nasaďte znovu.</p>");
  }
  const projects = (await env.DB.prepare("SELECT id, name, domain FROM projects ORDER BY name").all()).results || [];
  const projectId = url.searchParams.get("project") || projects[0]?.id || "";
  const notice = url.searchParams.get("notice") || "";
  const tab = normalizeTab(url.searchParams.get("tab"));
  const project = projectId
    ? await env.DB.prepare("SELECT * FROM projects WHERE id = ?").bind(projectId).first()
    : null;
  const leads = project
    ? (await env.DB.prepare("SELECT * FROM leads WHERE project_id = ? ORDER BY organization").bind(projectId).all()).results || []
    : [];
  const drafts = project
    ? (await env.DB.prepare(
        `SELECT d.*, l.organization, l.email AS lead_email
         FROM outbox_drafts d JOIN leads l ON l.id = d.lead_id
         WHERE d.project_id = ? ORDER BY d.created_at DESC LIMIT 80`
      ).bind(projectId).all()).results || []
    : [];
  const replies = project
    ? (await env.DB.prepare(
        `SELECT r.*, l.organization FROM replies r LEFT JOIN leads l ON l.id = r.lead_id
         WHERE r.project_id = ? ORDER BY r.created_at DESC LIMIT 40`
      ).bind(projectId).all()).results || []
    : [];
  const threads = project
    ? (await env.DB.prepare(
        "SELECT * FROM thread_messages WHERE project_id = ? ORDER BY created_at ASC"
      ).bind(projectId).all()).results || []
    : [];
  const social = project
    ? (await env.DB.prepare(
        "SELECT * FROM social_drafts WHERE project_id = ? ORDER BY created_at DESC LIMIT 40"
      ).bind(projectId).all()).results || []
    : [];
  const videos = project
    ? (await env.DB.prepare(
        "SELECT * FROM video_scenarios WHERE project_id = ? ORDER BY created_at DESC LIMIT 40"
      ).bind(projectId).all()).results || []
    : [];
  const sentOffers = drafts.filter((row) => Number(row.step) === 3 && row.status === "sent").length;
  const waiting = drafts.filter((row) => row.status === "draft").length + social.filter((row) => row.status === "draft").length;
  const socialReady = social.filter((row) => row.status === "draft" || row.status === "approved").length;
  const talking = leads.filter((row) => row.positive_reply_at).length;
  const tiers = project ? parseTiers(project.pricing_tiers_json) : [];
  const anchor = String(tiers[0]?.anchor || "");
  const anchorKc = Number((anchor.match(/(\d[\d\s]*)/) || [])[1]?.replace(/\s/g, "") || 0);
  const pipelineKc = talking * (anchorKc || 0);
  const options = projects
    .map((row) => `<option value="${esc(row.id)}"${row.id === projectId ? " selected" : ""}>${esc(row.name)} · ${esc(row.domain)}</option>`)
    .join("");
  const leadOptions = leads
    .map((row) => `<option value="${esc(row.id)}">${esc(row.organization)}</option>`)
    .join("");
  const now = new Date();
  const cap = project ? warmupCap(project.warmup_start_date, now, project.daily_limit) : 0;
  const lookupQ = url.searchParams.get("q") || "";
  let lookupBlock = "";
  if (tab === "kontakt" && lookupQ) {
    const found = await lookupAresQuery(lookupQ);
    lookupBlock = renderLookup(found, projectId, lookupQ);
  }
  const tabs = [
    ["fronta", "Fronta & Odesílání"],
    ["kontakt", "Přidat kontakt"],
    ["video", "Viral Video Factory"],
    ["studio", "Video Studio"],
    ["projekty", "Projekty"],
  ].map(([id, label]) => {
    const href = `/growth-cockpit?project=${encodeURIComponent(projectId)}&tab=${id}`;
    return `<a class="tab${tab === id ? " on" : ""}" href="${href}">${label}</a>`;
  }).join("");
  const articles = tab === "video" ? await loadMagazineArticles() : [];
  const studio = tab === "studio" ? await studioTab({ env, projectId, videos }) : "";
  return html(
    "Kokpit růstu",
    `${notice ? `<p class="note">${esc(notice)}</p>` : ""}
<section class="kpis" aria-label="Souhrn">
<article><p>Tržby v jednání (Kč)</p><strong>${pipelineKc.toLocaleString("cs-CZ")}</strong></article>
<article><p>Počet odeslaných nabídek</p><strong>${sentOffers}</strong></article>
<article><p>Čeká ke schválení</p><strong>${waiting}</strong></article>
<article><p>Připravené příspěvky na sítě</p><strong>${socialReady}</strong></article>
</section>
<form method="get" action="/growth-cockpit" class="switch">
<label>Projekt</label>
<input type="hidden" name="tab" value="${esc(tab)}">
<select name="project" onchange="vlvProjectChanged(this)">${options}</select>
<noscript><button type="submit">Zobrazit</button></noscript>
</form>
<nav class="tabs" aria-label="Sekce kokpitu">${tabs}</nav>
${tab === "fronta" ? queueTab({ project, projectId, leads, drafts, social, replies, threads, leadOptions, now, cap }) : ""}
${tab === "kontakt" ? contactTab({ projectId, leads, lookupQ, lookupBlock }) : ""}
${tab === "video" ? videoTab({ projectId, videos, articles }) : ""}
${studio}
${tab === "projekty" ? projectsTab({ projects, project }) : ""}
<form method="post" action="/growth-cockpit/logout"><button type="submit">Odhlásit</button></form>`,
    { front: helpModal() + actionRadar({ now, drafts, leads, replies }) }
  );
}

function normalizeTab(raw) {
  const tab = String(raw || "fronta");
  return ["fronta", "kontakt", "video", "studio", "projekty"].includes(tab) ? tab : "fronta";
}

function actionRadar({ now, drafts, leads, replies }) {
  const approved = (drafts || []).filter((row) => row.status === "approved" && !row.sent_at);
  const names = [];
  for (const row of approved) {
    if (row.organization && !names.includes(row.organization)) names.push(row.organization);
  }
  const waitingDrafts = (drafts || []).filter((row) => row.status === "draft");
  const replyLead = (replies || []).find((row) => row.lead_id)?.lead_id
    || (leads || []).find((row) => row.status === "replied" || row.status === "positive" || row.positive_reply_at)?.id
    || "";
  return `<section class="radar" aria-label="Co udělat teď">
<div class="radar-head">
<p class="radar-send">${esc(radarSendSentence(now, names))}</p>
<button type="button" class="help" onclick="document.getElementById('how').showModal()">? Jak to funguje</button>
</div>
<p class="radar-drafts">Ke schválení čeká ${esc(czechCount(waitingDrafts.length, "koncept", "koncepty", "konceptů"))}.</p>
<a class="big" href="#ke-schvaleni">Projít ke schválení</a>
${replyLead ? `<a class="reply-alert" href="#lead-${esc(replyLead)}">🔥 Máš novou odpověď od klienta — klikni pro reakci</a>` : ""}
</section>`;
}

function helpModal() {
  return `<dialog id="how">
<h2>Jak to funguje</h2>
<ol>
<li>Přidej firmu podle IČO nebo názvu. Kokpit se zeptá ARES a uloží kontakt. Sám nic neodešle.</li>
<li>Přečti e-mail a schval ho. V pracovní den od 8:00 do 16:30 odejde hned. Mimo to okno počká a odejde další pracovní den v 8:30.</li>
<li>Když klient odpoví Kláře Dvořákové, nahoře svítí upozornění. Otevři kartu a napiš reakci. Další dopis s nabídkou vznikne až po kladné odpovědi.</li>
<li>Schval scénář Burn or Wish nebo ViaLongeVita. Ve Video Studio stáhni MP4 do mobilu a CSV do Metricool.</li>
</ol>
<form method="dialog"><button type="submit">Zavřít</button></form>
</dialog>`;
}

function clientStep(lead, leadDrafts, leadReplies) {
  if (Number(lead?.contract_value_czk) > 0 || lead?.pipeline === "uzavreny_kontrakt" || lead?.pipeline === "uzavreno") return 5;
  if ((leadReplies || []).length || lead?.status === "replied" || lead?.status === "positive" || lead?.positive_reply_at) return 4;
  if ((leadDrafts || []).some((row) => row.status === "sent")) return 3;
  if ((leadDrafts || []).some((row) => row.status === "approved" && !row.sent_at)) return 2;
  return 1;
}

function stepperHtml(step) {
  const labels = [
    "1. Koncept",
    "2. Schváleno (čeká na 8:30)",
    "3. Odesláno",
    "4. Odpověděli",
    "5. Kontrakt",
  ];
  return `<ol class="stepper">${labels.map((label, index) => {
    const on = index + 1 === step;
    return `<li class="step${on ? " on" : ""}"${on ? " aria-current=\"step\"" : ""}>${label}</li>`;
  }).join("")}</ol>`;
}

function queueTab({ project, projectId, leads, drafts, social, replies, threads, leadOptions, now, cap }) {
  return `<p class="muted">Schválení v pracovní den 8:00–16:30 (Praha) odešle hned v rámci denního stropu. Večer a o víkendu jde dopis do fronty a odejde další pracovní den po 8:30. Teď je okamžité odeslání ${inImmediateSendWindow(now) ? "otevřené" : "zavřené"}. Denní strop: ${cap}.</p>
${project ? `<p class="muted">Od: ${esc(project.outreach_from)} · Odpovědi: ${esc(project.reply_to)}</p>` : ""}
<form method="post" action="/growth-cockpit/prepare">
<input type="hidden" name="project_id" value="${esc(projectId)}">
<button type="submit">Připravit koncepty</button>
</form>
<form method="post" action="/growth-cockpit/drafts/approve-bulk">
<input type="hidden" name="project_id" value="${esc(projectId)}">
<button type="submit" class="btn-ok">Hromadně schválit koncepty ve frontě</button>
</form>
<h2 id="ke-schvaleni">Karty klientů</h2>
${(leads || []).map((lead) => leadCard(lead, drafts, replies, threads, projectId, now)).join("") || "<p>Zatím žádný lead.</p>"}
<h2>Odpovědi klientů</h2>
<form method="post" action="/growth-cockpit/replies" class="stack">
<input type="hidden" name="project_id" value="${esc(projectId)}">
<label>Organizace</label>
<select name="lead_id" required>${leadOptions}</select>
<label>E-mail odesílatele (volitelné)</label>
<input name="from_email" type="email">
<label>Text odpovědi</label>
<textarea name="body_text" required rows="4"></textarea>
<label class="check"><input type="checkbox" name="positive" value="1"> Kladná odpověď — teprve potom smí vzniknout druhý dopis s nabídkou a cenami</label>
<button type="submit">Zapsat odpověď</button>
</form>
${replies.map((row) => `<article class="card"><p><strong>${esc(row.organization || "")}</strong> · ${row.positive ? "kladná" : "bez příslibu"}</p><pre>${esc(row.body_text)}</pre></article>`).join("")}
<h2>Sociální koncepty</h2>
<p class="muted">${projectId === "burnorwish" ? "Burn or Wish: 50:50 English drafts for Video Factory, TikTok, Instagram Reels, YouTube Shorts, Pinterest, and X. Direct call to burnorwish.com. A person approves; cron does not publish." : "Z každého nového článku: scénář TikTok na 30 sekund, B2B příspěvek na LinkedIn, newsletter. Schvaluje je člověk, cron je sám nepublikuje."}</p>
${social.map((row) => socialCard(row, projectId)).join("") || "<p>Zatím žádný sociální koncept.</p>"}`;
}

function contactTab({ projectId, leads, lookupQ, lookupBlock }) {
  return `<h2>Přidat nový kontakt (IČO, název firmy nebo e-mail)</h2>
<p class="muted">Vyhledání jde přes veřejné ARES REST API. Uložení založí kontakt a diplomatický koncept. Nic se samo neodešle.</p>
<form method="get" action="/growth-cockpit" class="stack">
<input type="hidden" name="project" value="${esc(projectId)}">
<input type="hidden" name="tab" value="kontakt">
<label>IČO, název firmy nebo e-mail</label>
<input name="q" value="${esc(lookupQ)}" required placeholder="41197518 nebo VZP nebo info@firma.cz">
<button type="submit">Vyhledat v ARES</button>
</form>
${lookupBlock}
<h2>Leady</h2>
<ul>${leads.map((row) => `<li>${esc(row.organization)} — ${esc(row.role_target || "")}${row.ico ? ` · IČO ${esc(row.ico)}` : ""}${row.segment ? ` · ${esc(row.segment)}` : ""}${row.email ? ` · ${esc(row.email)}` : " · e-mail chybí"}${row.seat ? ` · ${esc(row.seat)}` : ""}</li>`).join("")}</ul>`;
}

function renderLookup(found, projectId, query) {
  if (!found?.ok) return `<p class="warn">${esc(found?.error || "Vyhledání selhalo.")}</p>`;
  return (found.matches || []).map((row) => `<article class="card">
<p><strong>${esc(row.obchodniJmeno)}</strong>${row.ico ? ` · IČO ${esc(row.ico)}` : ""}</p>
<p class="muted">${esc(row.sidlo || "sídlo neuvedeno")} · ${esc(row.pravniForma || "právní forma neuvedena")}</p>
<p>Navržený segment: <strong>${esc(row.segment)}</strong></p>
<form method="post" action="/growth-cockpit/leads/save" class="stack">
<input type="hidden" name="project_id" value="${esc(projectId)}">
<input type="hidden" name="organization" value="${esc(row.obchodniJmeno)}">
<input type="hidden" name="ico" value="${esc(row.ico)}">
<input type="hidden" name="seat" value="${esc(row.sidlo)}">
<input type="hidden" name="legal_form" value="${esc(row.pravniForma)}">
<label>Segment</label>
<select name="segment">
${["firma_hr", "klinika_lazne", "lazne_wellness", "pojistovna", "stat_kraj_mesto"].map((seg) => `<option value="${seg}"${seg === row.segment ? " selected" : ""}>${seg}</option>`).join("")}
</select>
<label>E-mail (volitelné, bez něj se koncept nezaloží)</label>
<input name="email" type="email" value="${esc(found.email || "")}">
<label>Role / zaměření</label>
<input name="role_target" placeholder="prevence, HR, partnerství">
<button type="submit">Uložit kontakt a připravit diplomatický koncept</button>
</form>
</article>`).join("") || `<p>Žádný výsledek pro ${esc(query)}.</p>`;
}

function videoTab({ projectId, videos, articles }) {
  const burn = projectId === "burnorwish";
  const voice = burn ? "calm English voice" : "klidný ženský hlas";
  const chips = BURN_TOPIC_CHIPS.map((chip) => `<button type="button" class="chip" data-topic="${esc(chip.topic)}" data-url="">${esc(chip.label)}</button>`).join("");
  const articleButtons = (articles || []).map((row) => `<button type="button" class="chip" data-topic="${esc(row.title)}" data-url="${esc(row.url)}">${esc(row.title)}</button>`).join("");
  const articleList = articleButtons || `<p class="muted">Magazín teď nejde načíst. Téma můžete napsat ručně.</p>`;
  return `<h2>Viral Video Factory</h2>
<p class="muted" data-video-project="burnorwish"${burn ? "" : " hidden"}>${esc(videoFactoryHelp("burnorwish"))}</p>
<p class="muted" data-video-project="vialongevita"${burn ? " hidden" : ""}>${esc(videoFactoryHelp("vialongevita"))}</p>
<form method="post" action="/growth-cockpit/video" class="stack video-form">
<input type="hidden" name="project_id" value="${esc(projectId)}">
<label>Téma nebo článek z magazínu</label>
<input id="video-topic" name="topic" required placeholder="${esc(burn ? BURN_TOPIC_PLACEHOLDER : VLV_TOPIC_PLACEHOLDER)}">
<input id="video-article-url" type="hidden" name="article_url" value="">
<div data-video-project="burnorwish"${burn ? "" : " hidden"}>${chips}</div>
<div data-video-project="vialongevita"${burn ? " hidden" : ""}>${articleList}</div>
<label>Styl</label>
<select name="style">
<option value="mytus_fakt">mýtus vs. fakt</option>
<option value="emocionalni_pribeh">emoční příběh</option>
<option value="rychly_tip" selected>rychlý tip</option>
</select>
<label>Délka</label>
<select name="length_s">
<option value="15">15 s</option>
<option value="30" selected>30 s</option>
<option value="60">60 s</option>
</select>
<label>Hlas</label>
<input id="video-voice" name="voice" value="${esc(voice)}">
<label>Platforma</label>
<select name="platform">
<option value="tiktok">TikTok</option>
<option value="reels">Reels</option>
<option value="shorts">Shorts</option>
</select>
<button type="submit">Vygenerovat a odeslat</button>
</form>
<form method="post" action="/growth-cockpit/video/auto" class="video-auto">
<input type="hidden" name="project_id" value="${esc(projectId)}">
<button type="submit">✨ Navrhnout &amp; Vygenerovat automaticky</button>
</form>
${videos.map((row) => videoScenarioCard(row, projectId)).join("") || "<p>Zatím žádný video scénář.</p>"}`;
}

function videoScenarioCard(row, projectId) {
  const networks = (() => {
    try { return parseNetworks(JSON.parse(row.networks_json || "[]")); } catch { return parseNetworks(row.platform); }
  })();
  const boxes = VIDEO_NETWORKS.map((id) => `<label class="check"><input type="checkbox" name="network" value="${id}"${networks.includes(id) ? " checked" : ""}> ${id}</label>`).join("");
  return `<article class="card">
<p><strong>${esc(row.platform || "")}</strong> · ${esc(row.length_s || "")} s · ${esc(row.status || "draft")} · ${esc(row.webhook_status || "uloženo")}</p>
<pre>${esc(row.scenario_text)}</pre>
${row.webhook_error ? `<p class="warn">${esc(row.webhook_error)}</p>` : ""}
<form method="post" action="/growth-cockpit/video/approve" class="stack">
<input type="hidden" name="project_id" value="${esc(projectId)}">
<input type="hidden" name="id" value="${esc(row.id)}">
<label>Metricool blog id</label>
<input name="metricool_blog_id" value="${esc(row.metricool_blog_id || defaultMetricoolBlogId(projectId))}">
${boxes}
<button type="submit" class="btn-ok">Schválit pro Video Factory</button>
</form>
</article>`;
}

async function studioSnapshot(env) {
  const base = String(env?.VIDEO_STUDIO_URL || "").trim().replace(/\/$/, "");
  if (!base) return { online: false, files: [] };
  try {
    const health = await fetch(`${base}/health`, { signal: AbortSignal.timeout(2500) });
    if (!health.ok) return { online: false, files: [] };
    const page = await fetch(base, { signal: AbortSignal.timeout(2500) });
    const text = await page.text();
    const files = [];
    for (const match of text.matchAll(/\/media\/(vialongevita|burnorwish)\/((?:vialongevita|burnorwish)-[^"'<>\s]+\.mp4)/gi)) {
      const project = match[1].toLowerCase();
      const file = decodeURIComponent(match[2]);
      const href = `${base}/media/${project}/${encodeURIComponent(file)}`;
      if (!files.some((row) => row.href === href)) files.push({ project, file, href });
    }
    return { online: true, base, files };
  } catch {
    return { online: false, base, files: [] };
  }
}

function studioSection(title, files, csvHref, online) {
  const list = files.length
    ? files.map((row) => `<li><a class="file" href="${esc(row.href)}">${esc(row.file)}</a></li>`).join("")
    : "<li>Zatím žádné video.</li>";
  const mp4 = online && files[0]
    ? `<a class="big" href="${esc(files[0].href)}">Stáhnout MP4 do mobilu</a>`
    : `<button type="button" class="big" disabled>Stáhnout MP4 do mobilu</button>`;
  const csv = csvHref
    ? `<a class="big" href="${esc(csvHref)}">Stáhnout CSV pro Metricool</a>`
    : `<button type="button" class="big" disabled>Stáhnout CSV pro Metricool</button>`;
  return `<section><h2>${title}</h2><ul class="videos">${list}</ul>${mp4}${csv}</section>`;
}

async function studioTab({ env, videos }) {
  const snap = await studioSnapshot(env);
  const cz = (snap.files || []).filter((row) => row.project === "vialongevita");
  const en = (snap.files || []).filter((row) => row.project === "burnorwish");
  const base = snap.base || "";
  return `<h2>Video Studio</h2>
<p class="status ${snap.online ? "ok" : "wait"}">${snap.online ? "Online" : "Čeká na spuštění PC"}</p>
${studioSection("1. Projekt ViaLongeVita — CZ", cz, base ? `${base}/csv/metricool-vialongevita.csv` : "", snap.online)}
${studioSection("2. Projekt Burn or Wish — EN", en, base ? `${base}/csv/metricool-burnorwish.csv` : "", snap.online)}
${(videos || []).map((row) => videoScenarioCard(row, row.project_id || "vialongevita")).join("")}`;
}

function projectsTab({ projects, project }) {
  return `<h2>Projekty</h2>
<ul>${projects.map((row) => `<li>${esc(row.name)} · ${esc(row.domain)}</li>`).join("")}</ul>
${project ? `<p class="muted">Publikum: ${esc(project.audience || "neuvedeno")} · Nabídka: ${esc(project.tone_and_offer_prompt || "")}</p>` : ""}
<h2>+ Nový projekt</h2>
<form method="post" action="/growth-cockpit/projects" class="stack">
<label>ID</label><input name="id" required pattern="[a-z0-9-]{2,40}" placeholder="napr-projekt">
<label>Název</label><input name="name" required>
<label>Doména</label><input name="domain" required placeholder="example.com">
<label>E-mail odesílatele</label><input name="outreach_from" required placeholder="Klára Dvořáková &lt;klara.dvorakova@example.com&gt;">
<label>Reply-To</label><input name="reply_to" required placeholder="Klára Dvořáková &lt;klara.dvorakova@example.com&gt;">
<label>Publikum</label><input name="audience" placeholder="HR, kliniky, pojišťovny">
<label>Nabídka</label><textarea name="offer" rows="3" placeholder="Odborná spolupráce, přehled 2027, 14denní pilot"></textarea>
<input type="hidden" name="pricing_tiers_json" value="[]">
<input type="hidden" name="daily_limit" value="5">
<input type="hidden" name="warmup_start_date" value="${esc(pragueDate(new Date()))}">
<button type="submit">+ Nový projekt</button>
</form>`;
}

function leadCard(lead, drafts, replies, threads, projectId, now) {
  const leadDrafts = (drafts || []).filter((row) => row.lead_id === lead.id);
  const leadReplies = (replies || []).filter((row) => row.lead_id === lead.id);
  const pipeline = derivePipeline(lead, leadDrafts, leadReplies);
  const step = clientStep(lead, leadDrafts, leadReplies);
  const history = threadForLead(lead, leadDrafts, leadReplies, threads);
  const options = PIPELINE_STATES.map(([code, label]) => `<option value="${code}"${code === pipeline ? " selected" : ""}>${label}</option>`).join("");
  const pending = leadDrafts.filter((row) => row.status !== "sent").map((row) => ({
    direction: "sent",
    subject: row.subject,
    body_text: row.body_text,
    created_at: row.status === "approved" ? "Schváleno, čeká na odeslání" : "Koncept",
  }));
  const conversation = [...pending, ...history];
  const actions = leadDrafts.filter((row) => row.status === "draft" || (row.status === "approved" && !row.sent_at)).map((row) => draftActions(row, projectId, now)).join("");
  return `<article class="card client" id="lead-${esc(lead.id)}">
<details>
<summary>
${stepperHtml(step)}
<strong>${esc(lead.organization)}</strong>
<span>${lead.email ? esc(lead.email) : "e-mail chybí"}</span>
</summary>
<h3>Celá konverzace</h3>
${conversation.map((row) => `<article class="msg"><p class="muted">${esc(row.created_at || "")} · ${row.direction === "received" ? "Přijato" : "Odesláno"}${row.subject ? ` · ${esc(row.subject)}` : ""}</p><pre>${esc(row.body_text)}</pre></article>`).join("") || "<p>Zatím žádná odeslaná ani přijatá zpráva.</p>"}
<form method="post" action="/growth-cockpit/leads/card" class="stack">
<input type="hidden" name="project_id" value="${esc(projectId)}">
<input type="hidden" name="lead_id" value="${esc(lead.id)}">
<label>Poznámka</label>
<textarea name="note" rows="3">${esc(lead.note || "")}</textarea>
<label>Fáze</label>
<select name="pipeline">${options}</select>
<label>Hodnota kontraktu (Kč)</label>
<input name="contract_value_czk" inputmode="numeric" value="${esc(lead.contract_value_czk ?? "")}">
<button type="submit" class="btn-edit">Uložit kartu</button>
</form>
</details>
${actions}
</article>`;
}

function threadForLead(lead, drafts, replies, threads) {
  const stored = (threads || []).filter((row) => row.lead_id === lead.id);
  if (stored.length) return stored;
  const sent = (drafts || []).filter((row) => row.status === "sent").map((row) => ({
    direction: "sent",
    subject: row.subject,
    body_text: row.body_text,
    created_at: row.sent_at || row.created_at,
  }));
  const received = (replies || []).map((row) => ({
    direction: "received",
    subject: "",
    body_text: row.body_text,
    created_at: row.created_at,
  }));
  return [...sent, ...received].sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
}

function draftActions(row, projectId, now) {
  if (row.status === "approved") {
    return `<form method="post" action="/growth-cockpit/drafts/pause">
<input type="hidden" name="project_id" value="${esc(projectId)}">
<input type="hidden" name="id" value="${esc(row.id)}">
<button type="submit" class="btn-pause">Pozastavit (vrátit do konceptů)</button>
</form>`;
  }
  if (row.status !== "draft") return "";
  const immediate = inImmediateSendWindow(now);
  const approveLabel = immediate ? "Schválit a odeslat ihned" : "Schválit (odešle se v 8:30)";
  return `<form method="post" action="/growth-cockpit/drafts/approve">
<input type="hidden" name="project_id" value="${esc(projectId)}">
<input type="hidden" name="id" value="${esc(row.id)}">
<button type="submit" class="btn-now">${approveLabel}</button>
</form>
<details class="edit">
<summary>Upravit text</summary>
<form method="post" action="/growth-cockpit/drafts/edit" class="stack">
<input type="hidden" name="project_id" value="${esc(projectId)}">
<input type="hidden" name="id" value="${esc(row.id)}">
<input type="hidden" name="kind" value="email">
<label>Předmět</label>
<input name="subject" value="${esc(row.subject)}">
<label>Text</label>
<textarea name="body_text" rows="12">${esc(row.body_text)}</textarea>
<button type="submit" class="btn-edit">Uložit text</button>
</form>
</details>
<form method="post" action="/growth-cockpit/drafts/delete" onsubmit="return confirm('Smazat tento koncept? Nic se neodešle.')">
<input type="hidden" name="project_id" value="${esc(projectId)}">
<input type="hidden" name="id" value="${esc(row.id)}">
<button type="submit" class="btn-no">Smazat</button>
</form>
${row.last_error ? `<p class="warn">${esc(row.last_error)}</p>` : ""}`;
}

function socialCard(row, projectId) {
  const label = SOCIAL_KIND_LABELS[row.kind] || row.kind;
  return `<article class="card">
<p><strong>${label}</strong> · ${esc(row.article_title || "")}</p>
<form method="post" action="/growth-cockpit/drafts/edit" class="stack">
<input type="hidden" name="project_id" value="${esc(projectId)}">
<input type="hidden" name="id" value="${esc(row.id)}">
<input type="hidden" name="kind" value="social">
<textarea name="body_text" rows="8">${esc(row.body_text)}</textarea>
<button type="submit" class="btn-edit">Upravit</button>
</form>
<div class="actions">
<form method="post" action="/growth-cockpit/drafts/approve"><input type="hidden" name="project_id" value="${esc(projectId)}"><input type="hidden" name="id" value="${esc(row.id)}"><input type="hidden" name="kind" value="social"><button type="submit" class="btn-ok">Schválit a odeslat</button></form>
<form method="post" action="/growth-cockpit/drafts/reject"><input type="hidden" name="project_id" value="${esc(projectId)}"><input type="hidden" name="id" value="${esc(row.id)}"><input type="hidden" name="kind" value="social"><button type="submit" class="btn-no">Zamítnout</button></form>
</div>
</article>`;
}

async function lookupAresEndpoint(request, url) {
  let query = url.searchParams.get("q") || url.searchParams.get("ico") || url.searchParams.get("name") || "";
  if (request.method === "POST") {
    const type = request.headers.get("content-type") || "";
    if (type.includes("application/json")) {
      const body = await request.json().catch(() => ({}));
      query = String(body.q || body.ico || body.name || body.email || query);
    } else {
      const form = await request.formData();
      query = String(form.get("q") || form.get("ico") || form.get("name") || form.get("email") || query);
    }
  }
  const found = await lookupAresQuery(query);
  return Response.json(found, { status: found.ok ? 200 : 400 });
}

async function saveLead(request, env, url) {
  const form = await request.formData();
  const projectId = formProject(url, form);
  const organization = String(form.get("organization") || "").trim();
  if (!organization) throw new Error("Chybí název organizace.");
  const emailRaw = String(form.get("email") || "").trim();
  const email = emailRaw ? sanitizeEmail(emailRaw) : null;
  const id = crypto.randomUUID();
  await env.DB.prepare(
    `INSERT INTO leads (id, project_id, organization, role_target, email, contact_url, segment, status, ico, legal_form, seat)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'new', ?, ?, ?)`
  ).bind(
    id,
    projectId,
    organization.slice(0, 180),
    String(form.get("role_target") || "").slice(0, 120),
    email,
    String(form.get("ico") || "") ? `https://ares.gov.cz/ekonomicke-subjekty-v-be/rest/ekonomicke-subjekty/${String(form.get("ico"))}` : null,
    String(form.get("segment") || "firma_hr").slice(0, 40),
    String(form.get("ico") || "").slice(0, 8) || null,
    String(form.get("legal_form") || "").slice(0, 120) || null,
    String(form.get("seat") || "").slice(0, 240) || null
  ).run();
  let note = "Kontakt je uložený.";
  if (email) {
    const lead = await env.DB.prepare("SELECT * FROM leads WHERE id = ?").bind(id).first();
    await insertDraft(env, projectId, id, inquiryDraft(lead));
    note = "Kontakt je uložený a diplomatický koncept čeká ve frontě. Nic se neodeslalo.";
  }
  return redirect(url, projectId, note, "kontakt");
}

async function approveBulk(request, env, url) {
  const form = await request.formData();
  const projectId = formProject(url, form);
  const rows = (await env.DB.prepare(
    "SELECT id, step, body_text FROM outbox_drafts WHERE project_id = ? AND status = 'draft'"
  ).bind(projectId).all()).results || [];
  let approved = 0;
  const now = new Date().toISOString();
  for (const row of rows) {
    if (Number(row.step) === 1) {
      try { assertPresendInquiry(row.body_text); } catch { continue; }
    }
    if (![1, 4, 5].includes(Number(row.step))) continue;
    if (Number(row.step) === 4 || Number(row.step) === 5) {
      try { assertNudgeCopy(row.body_text); } catch { continue; }
    }
    await env.DB.prepare(
      "UPDATE outbox_drafts SET status = 'approved', approved_at = ? WHERE id = ?"
    ).bind(now, row.id).run();
    approved += 1;
  }
  const nowDate = new Date();
  let note = `Hromadně schváleno konceptů: ${approved}. Večer nebo o víkendu odejdou další pracovní den po 8:30.`;
  if (inImmediateSendWindow(nowDate)) {
    const sent = await sendApproved(env, projectId, nowDate);
    note = sent > 0 ? `Hromadně schváleno a odesláno: ${sent}.` : `Hromadně schváleno konceptů: ${approved}.`;
  }
  return redirect(url, projectId, note, "fronta");
}

async function createVideoScenario(request, env, url) {
  const form = await request.formData();
  const projectId = formProject(url, form);
  const topicRaw = String(form.get("topic") || "").trim();
  const postedUrl = String(form.get("article_url") || "").trim();
  const articleUrl = /^https?:\/\//i.test(postedUrl) ? postedUrl : (/^https?:\/\//i.test(topicRaw) ? topicRaw : "");
  const slug = (articleUrl.match(/\/article\/([^/?#]+)/) || [])[1] || "";
  const saved = await saveVideoScenario(env, {
    project_id: projectId,
    topic: articleUrl && topicRaw === articleUrl ? "" : topicRaw,
    article_url: articleUrl,
    article_slug: slug,
    style: String(form.get("style") || "rychly_tip"),
    length_s: Number(form.get("length_s") || 30),
    voice: String(form.get("voice") || ""),
    platform: String(form.get("platform") || "tiktok"),
  });
  const note = saved.webhook?.ok
    ? (saved.webhook.skipped ? "Scénář je uložený v kokpitu." : "Scénář je uložený a odeslaný.")
    : `Scénář je uložený. Webhook: ${saved.webhook?.error || "selhal"}`;
  return redirect(url, projectId, note, "video");
}

async function autoVideoScenario(request, env, url) {
  const form = await request.formData();
  const projectId = formProject(url, form);
  const burn = projectId === "burnorwish";
  let raw;
  if (burn) {
    const last = await env.DB.prepare(
      "SELECT topic, scenario_text FROM video_scenarios WHERE project_id = ? ORDER BY created_at DESC LIMIT 1"
    ).bind(projectId).first();
    const chip = nextBurnChip(`${last?.topic || ""} ${last?.scenario_text || ""}`);
    raw = {
      project_id: projectId,
      topic: chip.topic,
      kind: chip.kind,
      style: "emocionalni_pribeh",
      length_s: 60,
      voice: "calm English voice",
      platform: "tiktok",
      status: "approved",
    };
  } else {
    const pick = strongestProtocol(await loadMagazineArticles());
    if (!pick) throw new Error("Magazín teď nenabízí článek pro scénář.");
    raw = {
      project_id: projectId,
      topic: pick.title,
      article_url: pick.url,
      article_slug: pick.slug,
      style: "rychly_tip",
      length_s: 30,
      voice: "klidný ženský hlas",
      platform: "tiktok",
      status: "approved",
    };
  }
  await saveVideoScenario(env, raw);
  return redirect(url, projectId, "Scénář je ve frontě Video Studia.", "video");
}

async function loadMagazineArticles() {
  try {
    const [rssRes, homeRes] = await Promise.all([
      fetch("https://vialongevita.com/feed-cs.xml", { signal: AbortSignal.timeout(4000) }),
      fetch("https://vialongevita.com/cs", { signal: AbortSignal.timeout(4000) }),
    ]);
    const rss = rssRes.ok ? await rssRes.text() : "";
    const home = homeRes.ok ? await homeRes.text() : "";
    return withMentions(parseMagazineRss(rss), countArticleMentions(home)).slice(0, 12);
  } catch {
    return [];
  }
}

async function saveVideoScenario(env, raw) {
  const spec = normalizeVideoInput(raw);
  if (!spec.topic && spec.article_url) spec.topic = spec.article_url;
  spec.project_id = raw.project_id;
  if (raw.kind === "pain" || raw.kind === "wish") spec.kind = raw.kind;
  if (raw.article_slug) spec.article_slug = String(raw.article_slug);
  const scenario = videoScenarioText(spec);
  const webhook = await postVideoWebhook(env, {
    project_id: raw.project_id,
    ...spec,
    scenario_text: scenario,
    brand: raw.project_id === "burnorwish" ? "Burn or Wish" : "ViaLongeVita",
  });
  const id = crypto.randomUUID();
  const networks = parseNetworks(raw.networks || spec.platform);
  const status = raw.status === "approved" ? "approved" : "draft";
  await env.DB.prepare(
    `INSERT INTO video_scenarios (id, project_id, article_slug, article_url, topic, style, length_s, voice, platform, scenario_text, webhook_status, webhook_error, status, metricool_blog_id, networks_json)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(
    id,
    raw.project_id,
    spec.article_slug || null,
    spec.article_url || null,
    spec.topic || null,
    spec.style,
    spec.length_s,
    spec.voice,
    spec.platform,
    scenario,
    webhook.status || (webhook.ok ? "uloženo" : "webhook_error"),
    webhook.error || null,
    status,
    String(raw.metricool_blog_id || defaultMetricoolBlogId(raw.project_id)),
    JSON.stringify(networks)
  ).run();
  return { id, scenario, webhook };
}

async function approveVideoScenario(request, env, url) {
  const form = await request.formData();
  const projectId = formProject(url, form);
  const id = String(form.get("id") || "");
  const networks = parseNetworks(form.getAll("network"));
  const blogId = String(form.get("metricool_blog_id") || defaultMetricoolBlogId(projectId)).slice(0, 80);
  await env.DB.prepare(
    `UPDATE video_scenarios
     SET status = 'approved', metricool_blog_id = ?, networks_json = ?
     WHERE id = ? AND project_id = ?`
  ).bind(blogId, JSON.stringify(networks), id, projectId).run();
  return redirect(url, projectId, "Scénář je schválený pro Video Factory.", "studio");
}

async function insertThread(env, projectId, leadId, direction, subject, body, createdAt) {
  if (!leadId) return;
  await env.DB.prepare(
    `INSERT INTO thread_messages (id, project_id, lead_id, direction, subject, body_text, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).bind(crypto.randomUUID(), projectId, leadId, direction, subject || null, String(body || "").slice(0, 8000), createdAt || new Date().toISOString()).run();
}

async function prepareFollowups(env, projectId, now) {
  const leads = (await env.DB.prepare("SELECT * FROM leads WHERE project_id = ?").bind(projectId).all()).results || [];
  let made = 0;
  for (const lead of leads) {
    if (!lead.email) continue;
    if (lead.status === "replied" || lead.status === "positive" || lead.positive_reply_at) continue;
    if (lead.pipeline === "uzavreno" || lead.closed_reason) continue;
    const drafts = (await env.DB.prepare(
      "SELECT step, status, sent_at FROM outbox_drafts WHERE project_id = ? AND lead_id = ?"
    ).bind(projectId, lead.id).all()).results || [];
    const sent = drafts.filter((row) => row.status === "sent");
    if (!sent.length) continue;
    const followups = drafts.filter((row) => Number(row.step) === 4 || Number(row.step) === 5);
    if (followups.length >= 2) continue;
    if (followups.some((row) => row.status !== "sent" && row.status !== "rejected")) continue;
    const lastSent = sent.map((row) => row.sent_at).filter(Boolean).sort().at(-1);
    if (!lastSent || businessDaysBetween(lastSent, now) < 5) continue;
    const next = followups.some((row) => Number(row.step) === 4) ? 2 : 1;
    if (next === 2 && !followups.some((row) => Number(row.step) === 4 && row.status === "sent")) continue;
    await insertDraft(env, projectId, lead.id, followupDraft(lead, next));
    await env.DB.prepare("UPDATE leads SET followup_count = ? WHERE id = ?").bind(next, lead.id).run();
    made += 1;
  }
  return made;
}

async function closeSilentLeads(env, projectId, now) {
  const leads = (await env.DB.prepare("SELECT * FROM leads WHERE project_id = ?").bind(projectId).all()).results || [];
  let closed = 0;
  for (const lead of leads) {
    if (lead.status === "replied" || lead.status === "positive" || lead.positive_reply_at) continue;
    if (lead.pipeline === "uzavreno" || lead.closed_reason) continue;
    const second = await env.DB.prepare(
      "SELECT sent_at FROM outbox_drafts WHERE project_id = ? AND lead_id = ? AND step = 5 AND status = 'sent'"
    ).bind(projectId, lead.id).first();
    if (!second?.sent_at) continue;
    if (calendarDaysBetween(second.sent_at, now) < 7) continue;
    await env.DB.prepare(
      "UPDATE leads SET pipeline = 'uzavreno', status = 'closed', closed_reason = 'no_response' WHERE id = ?"
    ).bind(lead.id).run();
    closed += 1;
  }
  return closed;
}

async function ensureSchema(env) {
  if (!env.DB || env.__vlvSchemaReady) return;
  const statements = [
    "ALTER TABLE leads ADD COLUMN ico TEXT",
    "ALTER TABLE leads ADD COLUMN legal_form TEXT",
    "ALTER TABLE leads ADD COLUMN seat TEXT",
    "ALTER TABLE projects ADD COLUMN audience TEXT",
    "ALTER TABLE outbox_drafts ADD COLUMN body_html TEXT",
    "ALTER TABLE leads ADD COLUMN pipeline TEXT",
    "ALTER TABLE leads ADD COLUMN note TEXT",
    "ALTER TABLE leads ADD COLUMN contract_value_czk INTEGER",
    "ALTER TABLE leads ADD COLUMN followup_count INTEGER DEFAULT 0",
    "ALTER TABLE leads ADD COLUMN closed_reason TEXT",
    "ALTER TABLE leads ADD COLUMN last_outbound_at TEXT",
    `CREATE TABLE IF NOT EXISTS thread_messages (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      lead_id TEXT,
      direction TEXT NOT NULL,
      subject TEXT,
      body_text TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    )`,
    `CREATE TABLE IF NOT EXISTS video_scenarios (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      article_slug TEXT,
      article_url TEXT,
      topic TEXT,
      style TEXT,
      length_s INTEGER,
      voice TEXT,
      platform TEXT,
      scenario_text TEXT NOT NULL,
      webhook_status TEXT,
      webhook_error TEXT,
      status TEXT NOT NULL DEFAULT 'draft',
      metricool_blog_id TEXT,
      networks_json TEXT,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    )`,
    "ALTER TABLE video_scenarios ADD COLUMN status TEXT DEFAULT 'draft'",
    "ALTER TABLE video_scenarios ADD COLUMN metricool_blog_id TEXT",
    "ALTER TABLE video_scenarios ADD COLUMN networks_json TEXT",
  ];
  for (const sql of statements) {
    try { await env.DB.prepare(sql).run(); } catch { /* column or table already present */ }
  }
  try {
    const table = await env.DB.prepare("SELECT sql FROM sqlite_master WHERE name = 'outbox_drafts'").first();
    if (table?.sql && !String(table.sql).includes("1, 2, 3, 4, 5")) {
      await env.DB.prepare(`CREATE TABLE outbox_drafts_v3 (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL,
        lead_id TEXT NOT NULL,
        step INTEGER NOT NULL CHECK (step IN (1, 2, 3, 4, 5)),
        subject TEXT NOT NULL,
        body_text TEXT NOT NULL,
        body_html TEXT,
        status TEXT NOT NULL DEFAULT 'draft',
        approved_at TEXT,
        sent_at TEXT,
        sent_on TEXT,
        last_error TEXT,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      )`).run();
      await env.DB.prepare(`INSERT INTO outbox_drafts_v3
        (id, project_id, lead_id, step, subject, body_text, body_html, status, approved_at, sent_at, sent_on, last_error, created_at)
        SELECT id, project_id, lead_id, step, subject, body_text, body_html, status, approved_at, sent_at, sent_on, last_error, created_at
        FROM outbox_drafts`).run();
      await env.DB.prepare("DROP TABLE outbox_drafts").run();
      await env.DB.prepare("ALTER TABLE outbox_drafts_v3 RENAME TO outbox_drafts").run();
      await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_outbox_project ON outbox_drafts(project_id, status)").run();
      await env.DB.prepare("CREATE UNIQUE INDEX IF NOT EXISTS idx_outbox_step ON outbox_drafts(project_id, lead_id, step)").run();
    }
  } catch { /* keep the current table if rebuild cannot finish */ }
  try {
    const social = await env.DB.prepare("SELECT sql FROM sqlite_master WHERE name = 'social_drafts'").first();
    if (social?.sql && !String(social.sql).includes("'pinterest'")) {
      await env.DB.prepare(`CREATE TABLE social_drafts_v2 (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL,
        article_slug TEXT,
        article_title TEXT,
        kind TEXT NOT NULL CHECK (kind IN ('tiktok', 'linkedin', 'newsletter', 'video', 'reels', 'shorts', 'pinterest', 'x')),
        body_text TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'draft',
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      )`).run();
      await env.DB.prepare(`INSERT INTO social_drafts_v2
        (id, project_id, article_slug, article_title, kind, body_text, status, created_at)
        SELECT id, project_id, article_slug, article_title, kind, body_text, status, created_at
        FROM social_drafts`).run();
      await env.DB.prepare("DROP TABLE social_drafts").run();
      await env.DB.prepare("ALTER TABLE social_drafts_v2 RENAME TO social_drafts").run();
      await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_social_project ON social_drafts(project_id, status)").run();
      await env.DB.prepare("CREATE UNIQUE INDEX IF NOT EXISTS idx_social_article ON social_drafts(project_id, article_slug, kind)").run();
    }
  } catch { /* keep the current table if rebuild cannot finish */ }
  env.__vlvSchemaReady = true;
}

function loginPage(url, error) {
  return html(
    "Přihlášení",
    `${error ? `<p class="warn">${esc(error)}</p>` : ""}
<form method="post" action="/growth-cockpit/login" class="stack">
<label>Heslo redakce</label>
<input type="password" name="secret" required autocomplete="current-password">
<button type="submit">Vstoupit</button>
</form>
<p class="muted">Kokpit je jen pro redakci. Veřejné stránky sem nevolají.</p>`
  );
}

function html(title, body, options = {}) {
  const front = options.front || "";
  return new Response(`<!doctype html><html lang="cs"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex, nofollow"><meta name="theme-color" content="#0B0F17"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="VLV Growth"><link rel="manifest" href="/growth-cockpit/manifest.webmanifest"><link rel="apple-touch-icon" href="/growth-cockpit/apple-touch-icon.png"><title>${esc(title)} | ViaLongeVita Growth</title>
<style>
html,body{margin:0;overflow-x:hidden;background:#0B0F17;color:#f6f1e7;font:17px/1.5 system-ui,sans-serif}
[hidden]{display:none !important}
main{max-width:46rem;margin:auto;padding:1rem 1rem 5.5rem}
h1,h2{font-weight:650;line-height:1.25;overflow-wrap:anywhere}
.card,.kpis article{background:#151b27;border:1px solid rgba(197,179,134,.45);padding:1rem;margin:0 0 1rem;border-radius:12px}
.client summary{cursor:pointer;display:block;min-height:44px}
.client summary::-webkit-details-marker{display:none}
.client summary strong,.client summary span{display:block;overflow-wrap:anywhere}
.msg{border-top:1px solid rgba(197,179,134,.28);padding:.6rem 0}
.kpis{display:grid;grid-template-columns:1fr 1fr;gap:.7rem;margin:0 0 1rem}
.kpis article{margin:0}
.kpis p{margin:0 0 .35rem;color:#e6d7b0;font-size:.82rem}
.kpis strong{font-size:1.45rem}
.radar{background:#151b27;border:2px solid #e6d7b0;border-radius:16px;padding:1rem;margin:0 0 1rem}
.radar-head{display:flex;flex-wrap:wrap;gap:.6rem;align-items:flex-start;justify-content:space-between}
.radar-send{flex:1 1 16rem;font-size:1.25rem;font-weight:750;margin:0}
.radar-drafts{margin:.8rem 0 .2rem;font-size:1.05rem}
.help{width:auto;min-height:48px;margin:0;padding:.7rem 1rem;flex:0 0 auto}
label{display:block;margin:.7rem 0 .25rem;font:.85rem/1.3 system-ui,sans-serif}
input,select,textarea,button,a.big,a.file,a.tab,a.reply-alert{max-width:100%}
input,select,textarea,button{font:1rem/1.4 system-ui,sans-serif;width:100%;box-sizing:border-box}
input,select,textarea{padding:.7rem .75rem;border:1px solid #8ea0b8;background:#0f141e;color:#f6f1e7;border-radius:10px}
button,a.big,a.reply-alert{display:flex;align-items:center;justify-content:center;width:100%;margin-top:.7rem;background:#e6d7b0;color:#0B0F17;border:0;padding:.85rem 1rem;cursor:pointer;border-radius:12px;font-weight:800;min-height:48px;text-decoration:none;text-align:center;box-sizing:border-box}
button.chip{justify-content:flex-start;text-align:left;background:#151b27;color:#f6f1e7;border:1px solid #e6d7b0;font-weight:650}
button:disabled{opacity:.55;cursor:not-allowed}
.btn-ok{background:#e6d7b0;color:#0B0F17}
.btn-now{background:#1faa59;color:#04140c}
.btn-pause{background:#f0c14a;color:#1a1200}
.btn-edit,.edit summary{background:#2a3344;color:#f6f1e7}
.edit summary{display:flex;align-items:center;justify-content:center;min-height:48px;margin-top:.7rem;border-radius:12px;font-weight:800;cursor:pointer;list-style:none}
.edit summary::-webkit-details-marker{display:none}
.btn-no{background:#8d2434;color:#fff}
.stepper{display:grid;grid-template-columns:minmax(0,1fr);gap:.35rem;margin:0 0 .7rem;padding:0;list-style:none}
.step{min-height:44px;display:flex;align-items:center;padding:.4rem .55rem;border-radius:10px;border:1px solid #8ea0b8;color:#d5deea;overflow-wrap:anywhere}
.step.on{background:#e6d7b0;color:#0B0F17;font-weight:800;border-color:#e6d7b0}
.tabs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.5rem;margin:0 0 1rem}
.tab{display:flex;align-items:center;justify-content:center;padding:.85rem .7rem;border-radius:12px;background:#151b27;color:#f6f1e7;text-decoration:none;text-align:center;border:1px solid rgba(230,215,176,.45);min-height:48px;overflow-wrap:anywhere}
.tab.on{background:#e6d7b0;color:#0B0F17;font-weight:800}
.reply-alert{background:#8d2434;color:#fff;font-size:1.05rem}
.status{font-weight:800;font-size:1.15rem}
.status.ok{color:#8ef0b2}
.status.wait{color:#f0c14a}
.videos{padding:0;list-style:none}
.videos .file{display:flex;align-items:center;min-height:48px;margin:.4rem 0;padding:.6rem .8rem;border-radius:12px;background:#151b27;color:#f6f1e7;text-decoration:none;border:1px solid #8ea0b8}
dialog{width:min(36rem,calc(100vw - 1.5rem));max-width:calc(100vw - 1.5rem);background:#151b27;color:#f6f1e7;border:2px solid #e6d7b0;border-radius:16px;padding:1rem}
dialog::backdrop{background:rgba(0,0,0,.78)}
dialog ol{padding-left:1.2rem}
dialog li{margin:.7rem 0}
.switch select{max-width:100%}
@media (max-width:420px){main{padding:.8rem .8rem 5.5rem} .kpis{grid-template-columns:1fr}}
@media (min-width:800px){.stepper{grid-template-columns:repeat(5,minmax(0,1fr))}}
.note{padding:.7rem .8rem;background:#1c2a22;border-left:3px solid #8ef0b2}
.warn{color:#ffd0c6}
.muted{color:#d5deea;font:.95rem/1.45 system-ui,sans-serif}
pre{white-space:pre-wrap;overflow-wrap:anywhere;font:1rem/1.45 system-ui,sans-serif;margin:.4rem 0 0}
.check{font:.95rem/1.4 system-ui,sans-serif}
a{color:#e6d7b0}
:focus-visible{outline:3px solid #f6f1e7;outline-offset:2px}
</style></head><body><main>${front}${front ? "" : `<p class="muted">ViaLongeVita · kokpit růstu</p>`}<h1>${esc(title)}</h1>${body}</main>
<script>
function vlvProjectChanged(select){
  var project=select.value==="burnorwish"?"burnorwish":"vialongevita";
  var topic=document.getElementById("video-topic");
  if(topic){
    topic.placeholder=project==="burnorwish"?"${BURN_TOPIC_PLACEHOLDER}":"${VLV_TOPIC_PLACEHOLDER}";
    topic.value="";
  }
  var article=document.getElementById("video-article-url");
  if(article) article.value="";
  document.querySelectorAll("[data-video-project]").forEach(function(node){
    node.hidden=node.getAttribute("data-video-project")!==project;
  });
  document.querySelectorAll("form.video-form input[name=project_id], form.video-auto input[name=project_id]").forEach(function(input){
    input.value=project;
  });
  var voice=document.getElementById("video-voice");
  if(voice&&(voice.value==="klidný ženský hlas"||voice.value==="calm English voice")){
    voice.value=project==="burnorwish"?"calm English voice":"klidný ženský hlas";
  }
  if(select.form) select.form.submit();
}
document.addEventListener("click",function(event){
  var chip=event.target.closest&&event.target.closest("[data-topic]");
  if(!chip) return;
  var topic=document.getElementById("video-topic");
  var article=document.getElementById("video-article-url");
  if(topic) topic.value=chip.getAttribute("data-topic")||"";
  if(article) article.value=chip.getAttribute("data-url")||"";
});
if("serviceWorker" in navigator){navigator.serviceWorker.register("/growth-cockpit/sw.js",{scope:"/growth-cockpit"}).catch(function(){});}
</script>
</body></html>`, {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
      "x-robots-tag": "noindex, nofollow",
    },
  });
}

async function pwaAsset(request, env, path) {
  if (request.method !== "GET" && request.method !== "HEAD") return null;
  const map = {
    "/robots.txt": "/robots.txt",
    "/manifest.webmanifest": "/manifest.webmanifest",
    "/growth-cockpit/manifest.webmanifest": "/manifest.webmanifest",
    "/growth-cockpit/sw.js": "/sw.js",
    "/sw.js": "/sw.js",
    "/growth-cockpit/icon-192.png": "/icon-192.png",
    "/growth-cockpit/icon-512.png": "/icon-512.png",
    "/growth-cockpit/apple-touch-icon.png": "/apple-touch-icon.png",
  };
  const file = map[path];
  if (!file || !env.ASSETS) return null;
  const assetUrl = new URL(file, request.url);
  const res = await env.ASSETS.fetch(new Request(assetUrl, { method: "GET" }));
  if (!res.ok) return null;
  const headers = new Headers(res.headers);
  if (file.endsWith(".webmanifest")) headers.set("content-type", "application/manifest+json; charset=utf-8");
  if (file.endsWith(".js")) headers.set("content-type", "text/javascript; charset=utf-8");
  if (file.endsWith(".png")) headers.set("content-type", "image/png");
  if (file.endsWith(".txt")) headers.set("content-type", "text/plain; charset=utf-8");
  headers.set("cache-control", "no-cache");
  if (path.startsWith("/growth-cockpit") || path === "/robots.txt") {
    headers.set("x-robots-tag", "noindex, nofollow");
  }
  return new Response(request.method === "HEAD" ? null : res.body, { status: 200, headers });
}

function withNoIndex(response, path) {
  if (!response) return response;
  if (!(String(path || "").startsWith("/growth-cockpit") || path === "/robots.txt")) return response;
  const headers = new Headers(response.headers);
  headers.set("x-robots-tag", "noindex, nofollow");
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

function redirect(url, projectId, notice, tab) {
  const next = new URL("/growth-cockpit", url.origin);
  if (projectId) next.searchParams.set("project", projectId);
  if (tab) next.searchParams.set("tab", tab);
  if (notice) next.searchParams.set("notice", notice);
  return Response.redirect(next.toString(), 303);
}

function formProject(url, form) {
  return String(form.get("project_id") || url.searchParams.get("project") || "vialongevita");
}

function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function authorized(request, env) {
  if (await bearerOk(request, env)) return true;
  const expected = String(env.ADMIN_SECRET || "");
  if (!expected) return false;
  const cookie = readCookie(request, "growth_cockpit");
  if (!cookie) return false;
  const token = await sessionToken(expected);
  return timingSafeEqual(cookie, token);
}

async function bearerOk(request, env) {
  const expected = String(env.GROWTH_INGEST_SECRET || env.ADMIN_SECRET || "");
  if (!expected) return false;
  const header = String(request.headers.get("authorization") || "");
  const token = header.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : "";
  return Boolean(token) && timingSafeEqual(token, expected);
}

async function sessionToken(secret) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`growth-cockpit:${secret}`));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function readCookie(request, name) {
  const raw = request.headers.get("cookie") || "";
  for (const part of raw.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return rest.join("=");
  }
  return "";
}

function timingSafeEqual(a, b) {
  const left = new TextEncoder().encode(String(a));
  const right = new TextEncoder().encode(String(b));
  if (left.length !== right.length || left.length === 0) return false;
  let diff = 0;
  for (let i = 0; i < left.length; i += 1) diff |= left[i] ^ right[i];
  return diff === 0;
}
