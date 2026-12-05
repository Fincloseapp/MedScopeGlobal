"use client";

import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import { journalCopy } from "@/lib/protocols/journal-copy";
import {
  JOURNAL_ANCHOR_EVENT,
  JOURNAL_EVENT,
  bestMedal,
  boardId,
  buildReport,
  daysWithProgress,
  eachDay,
  formatDay,
  isDayKey,
  localDayKey,
  readJournal,
  readJournalAnchor,
  readJournalName,
  writeJournalAnchor,
  writeJournalName,
  type BoardRow,
  type JournalEntry,
  type JournalPeriod,
  type MedalTier,
} from "@/lib/protocols/journal";
import { ProtocolInstall } from "@/components/protocols/protocol-install";

const METAL: Record<Exclude<MedalTier, "none">, { face: string; rim: string; ribbon: string }> = {
  bronze: { face: "#a56b3c", rim: "#6e4424", ribbon: "#8c4e28" },
  silver: { face: "#e7ebf0", rim: "#7d868f", ribbon: "#b7c0c8" },
  gold: { face: "#e6c56a", rim: "#8a6a2f", ribbon: "#c4a15a" },
  diamond: { face: "#e7f6fb", rim: "#3d6f86", ribbon: "#9fd4e4" },
};

export function AwardMark({ tier, large = false }: { tier: MedalTier; large?: boolean }) {
  const known = tier === "bronze" || tier === "silver" || tier === "gold" || tier === "diamond";
  const metal = known ? METAL[tier] : null;
  const width = large ? 92 : 42;
  if (tier === "diamond" && metal) {
    return (
      <svg className={large ? "vlv-cup is-large" : "vlv-cup"} width={width} viewBox="0 0 72 84" aria-hidden="true">
        <path d="M22 8h28l-3 16c6 1 12 6 12 14 0 10-8 16-18 16h-10c-10 0-18-6-18-16 0-8 6-13 12-14z" fill={metal.face} stroke={metal.rim} strokeWidth="2" />
        <path d="M24 54h24l-4 8H28z" fill={metal.ribbon} />
        <path d="M26 62h20v6H26z" fill={metal.rim} />
        <path d="M36 22l3 7h7l-5.5 4.2 2.1 6.8L36 36l-6.6 4 2.1-6.8L26 29h7z" fill={metal.rim} />
      </svg>
    );
  }
  return (
    <svg className={large ? "vlv-cup is-large" : "vlv-cup"} width={width} viewBox="0 0 72 84" aria-hidden="true">
      <path d="M26 6h8l2 16h-12zM38 6h8l-2 16H36z" fill={metal?.ribbon ?? "none"} stroke="#8a6a2f" strokeWidth="1.4" />
      <circle cx="36" cy="48" r="22" fill={metal?.face ?? "none"} stroke={metal?.rim ?? "#8a6a2f"} strokeWidth="2" />
      <circle cx="36" cy="48" r="14" fill="none" stroke={metal?.rim ?? "#c4b49a"} strokeWidth="1.2" />
    </svg>
  );
}

export function ProtocolJournal({ locale, streak }: { locale: string; streak: number | null }) {
  const copy = journalCopy(locale);
  const [period, setPeriod] = useState<JournalPeriod>("day");
  // Seed today so report + mobile CTA exist on first paint (session anchor syncs in effect).
  const [anchor, setAnchor] = useState<string>(() => localDayKey());
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [name, setName] = useState("");
  const [publishedName, setPublishedName] = useState("");
  const [rows, setRows] = useState<BoardRow[]>([]);
  const [stored, setStored] = useState<boolean | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [selfId, setSelfId] = useState("");

  function reload(seedName = false) {
    setEntries(readJournal());
    const saved = readJournalName();
    setPublishedName(saved);
    if (seedName) setName((current) => current || saved);
    setSelfId(boardId());
  }

  function chooseDay(next: string) {
    if (!isDayKey(next)) return;
    setAnchor(next);
    writeJournalAnchor(next);
  }

  async function loadBoard() {
    try {
      const res = await fetch("/api/protocols/board");
      if (!res.ok) return;
      const json = (await res.json()) as { rows?: BoardRow[]; stored?: boolean };
      setRows(Array.isArray(json.rows) ? json.rows : []);
      setStored(json.stored !== false);
    } catch {
      setStored(false);
    }
  }

  useLayoutEffect(() => {
    chooseDay(readJournalAnchor());
    reload(true);
    const onChange = () => reload(false);
    const onAnchor = () => {
      const date = readJournalAnchor();
      if (isDayKey(date)) setAnchor(date);
    };
    window.addEventListener(JOURNAL_EVENT, onChange);
    window.addEventListener(JOURNAL_ANCHOR_EVENT, onAnchor);
    return () => {
      window.removeEventListener(JOURNAL_EVENT, onChange);
      window.removeEventListener(JOURNAL_ANCHOR_EVENT, onAnchor);
    };
  }, []);

  useEffect(() => {
    void loadBoard();
  }, []);

  const report = useMemo(
    () => (anchor && isDayKey(anchor) ? buildReport(entries, period, anchor) : null),
    [entries, period, anchor]
  );
  const status = !report || report.total === 0 ? copy.empty : report.done >= report.total ? copy.done : copy.partial;
  const dayDetail = anchor ? entries.filter((entry) => entry.date === anchor) : [];
  const calendar = report && period !== "day" ? eachDay(report.start, report.end) : [];

  function openPlan() {
    const today = localDayKey();
    chooseDay(today);
    setPeriod("day");
    window.requestAnimationFrame(() => {
      document.getElementById("plan")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  async function share() {
    if (!report) return;
    const lines = report.days.map((day) => `${formatDay(day.date, locale)} · ${day.title} · ${copy.count.replace("{done}", String(day.done)).replace("{total}", String(day.total))}`);
    const range =
      report.start === report.end
        ? formatDay(report.start, locale)
        : `${formatDay(report.start, locale)} – ${formatDay(report.end, locale)}`;
    const text = [`ViaLongeVita · ${copy.title}`, range, copy.medal[report.medal], status, ...lines].join("\n");
    try {
      if (navigator.share) {
        await navigator.share({ title: copy.title, text });
        return;
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
    }
    try {
      await navigator.clipboard.writeText(text);
      setNote(copy.shared);
    } catch {
      setNote(null);
    }
  }

  async function publish() {
    const trimmed = name.trim();
    if (trimmed.length < 2) return;
    writeJournalName(trimmed);
    setPublishedName(trimmed);
    const days = daysWithProgress(entries);
    const medal = bestMedal(entries.map((entry) => buildReport([entry], "day", entry.date).medal));
    try {
      const res = await fetch("/api/protocols/board", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: boardId(), name: trimmed, days, medal }),
      });
      const json = (await res.json()) as { rows?: BoardRow[]; stored?: boolean };
      if (Array.isArray(json.rows)) setRows(json.rows);
      setStored(json.stored !== false);
    } catch {
      setStored(false);
    }
  }

  const lifetimeMedal = bestMedal(entries.map((entry) => buildReport([entry], "day", entry.date).medal));
  const selfRow: BoardRow | null = publishedName.trim().length >= 2 && selfId
    ? { id: selfId, display_name: publishedName.trim(), days_done: daysWithProgress(entries), medal: lifetimeMedal }
    : null;
  const visibleRows = [...rows.filter((row) => row.id !== selfId), ...(selfRow ? [selfRow] : [])].sort(
    (a, b) => b.days_done - a.days_done || a.display_name.localeCompare(b.display_name)
  );

  return (
    <section className="vlv-journal" id="flow" aria-label={copy.title}>
      <article className="vlv-report-sheet">
        <p className="vlv-kicker">{copy.kicker}</p>
        <h2>{copy.title}</h2>
        <p className="vlv-journal-lead">{copy.lead}</p>

        <ProtocolInstall
          kicker={copy.appKicker}
          title={copy.appTitle}
          lead={copy.appLead}
          cta={copy.appCta}
          installed={copy.appInstalled}
          ios={copy.appIos}
          android={copy.appAndroid}
          hint={copy.appHint}
          site={copy.appSite}
        />

        <div className="vlv-journal-switch">
        {(["day", "week", "month"] as const).map((item) => (
          <button key={item} type="button" aria-pressed={period === item} onClick={() => setPeriod(item)}>
            {copy[item]}
          </button>
        ))}
        <label>
          <input
            type="date"
            value={anchor ?? ""}
            suppressHydrationWarning
            onChange={(event) => {
              if (isDayKey(event.target.value)) chooseDay(event.target.value);
            }}
          />
        </label>
      </div>

        {report ? (
          <>
            <div className="vlv-report-award">
              <AwardMark tier={report.medal} large />
              <div>
                <strong>{copy.medal[report.medal]}</strong>
                <p suppressHydrationWarning>{report.start === report.end ? formatDay(report.start, locale) : `${formatDay(report.start, locale)} – ${formatDay(report.end, locale)}`}</p>
                <p>{status}</p>
                {report.total ? <p>{copy.count.replace("{done}", String(report.done)).replace("{total}", String(report.total))}</p> : null}
                {streak ? <p className="vlv-streak">{copy.streak.replace("{n}", String(streak))}</p> : null}
              </div>
            </div>
            {period === "day" ? (
              <ul className="vlv-report-moves">
                {dayDetail.flatMap((entry) =>
                  entry.exercises.map((exercise) => (
                    <li key={`${entry.week}-${entry.day}-${exercise.id}`} className={exercise.done ? "is-done" : undefined}>
                      <span>{exercise.done ? "●" : "○"}</span>
                      <span>{exercise.name}</span>
                    </li>
                  ))
                )}
              </ul>
            ) : (
              <div className="vlv-cal">
                <div className="vlv-report-heads" aria-hidden="true">
                  {(locale.toLowerCase().startsWith("de")
                    ? ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"]
                    : locale.toLowerCase().startsWith("en")
                      ? ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"]
                      : ["Po", "Út", "St", "Čt", "Pá", "So", "Ne"]
                  ).map((label) => <span key={label}>{label}</span>)}
                </div>
                <ol className="vlv-report-grid">
                  {Array.from({ length: period === "month" && calendar[0] ? (new Date(Number(calendar[0].slice(0, 4)), Number(calendar[0].slice(5, 7)) - 1, 1).getDay() + 6) % 7 : 0 }).map((_, index) => (
                    <li key={`pad-${index}`} />
                  ))}
                  {calendar.map((date) => {
                    const day = report.days.find((item) => item.date === date);
                    return (
                      <li key={date}>
                        <button
                          type="button"
                          className={day ? `is-${day.medal}` : undefined}
                          onClick={() => { chooseDay(date); setPeriod("day"); }}
                        >
                          <strong>{Number(date.slice(8))}</strong>
                          {day ? <AwardMark tier={day.medal} /> : <span aria-hidden="true">·</span>}
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </div>
            )}
          </>
        ) : null}
        <p className="vlv-report-note">{copy.note}</p>
        <div className="vlv-report-actions">
          <button type="button" onClick={() => window.print()}>{copy.download}</button>
          <button type="button" onClick={() => void share()}>{copy.share}</button>
        </div>
        {note ? <p>{note}</p> : null}
        <details className="vlv-board">
          <summary>{copy.boardTitle}</summary>
          <p>{copy.boardLead}</p>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void publish();
            }}
          >
            <label>
              {copy.boardName}
              <input maxLength={24} value={name} onChange={(event) => setName(event.target.value)} />
            </label>
            <button type="submit">{copy.boardSave}</button>
          </form>
          {visibleRows.length ? (
            <ol>
              {visibleRows.map((row, index) => (
                <li key={row.id} className={row.id === selfId ? "is-you" : undefined}>
                  <span>{index + 1}</span>
                  <AwardMark tier={row.medal === "bronze" || row.medal === "silver" || row.medal === "gold" || row.medal === "diamond" ? row.medal : "none"} />
                  <strong>{row.display_name}</strong>
                  <em>
                    {row.days_done} {copy.days}
                    {row.id === selfId ? ` · ${copy.boardYou}` : ""}
                  </em>
                </li>
              ))}
            </ol>
          ) : (
            <p>{copy.boardEmpty}</p>
          )}
          {stored === false ? <p>{copy.boardLocal}</p> : null}
        </details>

        {report ? (
          <div className="vlv-mobile-cta" role="region" aria-label={copy.title}>
            <p>
              <strong>{copy.medal[report.medal]}</strong>
              <span>{report.total ? copy.count.replace("{done}", String(report.done)).replace("{total}", String(report.total)) : copy.empty}</span>
              {streak ? <em>{copy.streak.replace("{n}", String(streak))}</em> : null}
            </p>
            <div>
              <button type="button" onClick={openPlan}>{copy.ctaPlan}</button>
              <button type="button" className="is-primary" onClick={() => void share()}>{copy.ctaShare}</button>
            </div>
          </div>
        ) : null}
      </article>
    </section>
  );
}
