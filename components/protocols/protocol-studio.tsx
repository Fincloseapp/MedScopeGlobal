"use client";

import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { AppearancePicker } from "@/components/protocols/appearance-picker";
import { ExerciseMedia } from "@/components/protocols/exercise-media";
import { ProtocolDossier } from "@/components/protocols/protocol-dossier";
import { ProtocolJournal } from "@/components/protocols/protocol-journal";
import { DEFAULT_AVATAR, readAvatarStored, type FlowAvatar } from "@/lib/protocols/avatar";
import { avatarCopy } from "@/lib/protocols/avatar-copy";
import { protocolCopy } from "@/lib/protocols/copy";
import {
  buildProtocol,
  isProtocolAge,
  isProtocolEnvironment,
  isProtocolGender,
  isProtocolGoal,
  protocolHref,
  type ProtocolSelection,
} from "@/lib/protocols/build";
import { journalCopy } from "@/lib/protocols/journal-copy";
import {
  JOURNAL_ANCHOR_EVENT,
  JOURNAL_EVENT,
  checkKey,
  isDayKey,
  journalStreak,
  localDayKey,
  readJournal,
  readJournalAnchor,
  upsertJournalEntry,
  writeJournalAnchor,
} from "@/lib/protocols/journal";
import { applyPersonalDose, type BodyDossier } from "@/lib/protocols/profile";
import type { ProtocolPrice, ProtocolTierId } from "@/lib/protocols/pricing";

export function ProtocolStudio({
  locale,
  initial,
  unlocked,
  unlockUntil,
  prices,
}: {
  locale: string;
  initial: ProtocolSelection;
  unlocked: boolean;
  unlockUntil: string | null;
  prices: ProtocolPrice[];
}) {
  const copy = protocolCopy(locale);
  const journal = journalCopy(locale);
  const look = avatarCopy(locale);
  const [selection, setSelection] = useState(initial);
  const [avatar, setAvatar] = useState<FlowAvatar>({ ...DEFAULT_AVATAR, gender: initial.gender });
  const [pendingTier, setPendingTier] = useState<ProtocolTierId | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [checks, setChecks] = useState<Record<string, boolean>>({});
  const [journalDate, setJournalDate] = useState("");
  const [dossier, setDossier] = useState<BodyDossier | null>(null);
  const [rewardStreak, setRewardStreak] = useState<number | null>(null);
  const protocol = useMemo(() => buildProtocol(locale, selection), [locale, selection]);
  const journalDateRef = useRef("");

  // ASSETS shell is baked as female. Avatar LS owns gender (picker); URL is only a fallback
  // when nothing is saved — never let a stale ?gender=female overwrite a saved male.
  useLayoutEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlGender = params.get("gender");
    const urlAge = params.get("age");
    const urlEnv = params.get("env");
    const urlGoal = params.get("goal");
    const stored = readAvatarStored();
    setSelection((prev) => {
      let gender = prev.gender;
      if (stored) gender = stored.gender;
      else if (isProtocolGender(urlGender)) gender = urlGender;
      const age = isProtocolAge(urlAge) ? urlAge : prev.age;
      const env = isProtocolEnvironment(urlEnv) ? urlEnv : prev.env;
      const goal = isProtocolGoal(urlGoal) ? urlGoal : prev.goal;
      if (gender === prev.gender && age === prev.age && env === prev.env && goal === prev.goal) return prev;
      const next = { ...prev, gender, age, env, goal };
      const href = protocolHref(locale, next);
      const current = `${window.location.pathname}${window.location.search}`;
      if (current !== href) window.history.replaceState(window.history.state, "", href);
      return next;
    });
    if (stored) setAvatar(stored);
  }, [locale]);

  useLayoutEffect(() => {
    const apply = (forceChecks = false) => {
      const date = readJournalAnchor();
      const dateChanged = journalDateRef.current !== date;
      if (!dateChanged && !forceChecks && journalDateRef.current) return;
      journalDateRef.current = date;
      if (dateChanged) setJournalDate(date);
      const next: Record<string, boolean> = {};
      const entries = readJournal();
      for (const entry of entries) {
        if (entry.date !== date) continue;
        for (const exercise of entry.exercises) {
          if (exercise.done) next[checkKey(date, entry.week, entry.day, exercise.id)] = true;
        }
      }
      setChecks(next);
      const streak = journalStreak(entries);
      setRewardStreak(streak || null);
    };
    apply(true);
    const onAnchor = () => apply(false);
    const onJournal = () => apply(true);
    window.addEventListener(JOURNAL_ANCHOR_EVENT, onAnchor);
    window.addEventListener(JOURNAL_EVENT, onJournal);
    return () => {
      window.removeEventListener(JOURNAL_ANCHOR_EVENT, onAnchor);
      window.removeEventListener(JOURNAL_EVENT, onJournal);
    };
  }, []);

  function setPlan(next: ProtocolSelection | ((prev: ProtocolSelection) => ProtocolSelection)) {
    setSelection((prev) => {
      const resolved = typeof next === "function" ? next(prev) : next;
      // history.replaceState keeps React state; Next soft-nav remounts ASSETS HTML as female.
      const href = protocolHref(locale, resolved);
      if (typeof window !== "undefined") {
        const current = `${window.location.pathname}${window.location.search}`;
        if (current !== href) {
          window.history.replaceState(window.history.state, "", href);
        }
      }
      return resolved;
    });
  }

  async function buy(tier: ProtocolTierId) {
    setPendingTier(tier);
    setError(null);
    try {
      // On vialongevita.com, OpenNext `/api/checkout/protocol` hits Workers Free
      // Error 1102. Edge pay worker owns Stripe session create + cookie return.
      const onVlv =
        typeof window !== "undefined" &&
        /(^|\.)vialongevita\.com$/i.test(window.location.hostname);
      if (onVlv) {
        const params = new URLSearchParams({
          kind: "protocol",
          tier,
          locale,
          next: `/${locale}/vialongevita/protokoly`,
          gender: selection.gender,
          age: selection.age,
          env: selection.env,
          goal: selection.goal,
        });
        window.location.href = `/api/vlv/checkout?${params.toString()}`;
        return;
      }
      const res = await fetch("/api/checkout/protocol", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tier, locale, selection }),
      });
      const json = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !json.url) {
        setError(json.error || copy.checkoutError);
        setPendingTier(null);
        return;
      }
      window.location.href = json.url;
    } catch {
      setError(copy.checkoutError);
      setPendingTier(null);
    }
  }

  function activeJournalDate() {
    if (isDayKey(journalDateRef.current)) return journalDateRef.current;
    if (isDayKey(journalDate)) return journalDate;
    return localDayKey();
  }

  function saveDiary(
    week: number,
    day: number,
    title: string,
    exercises: { id: string; name: string }[],
    nextChecks: Record<string, boolean>
  ) {
    const date = activeJournalDate();
    if (!isDayKey(journalDate) || journalDate !== date) {
      journalDateRef.current = date;
      setJournalDate(date);
      writeJournalAnchor(date);
    }
    const entries = upsertJournalEntry({
      date,
      week,
      day,
      title,
      exercises: exercises.map((exercise) => ({
        id: exercise.id,
        name: exercise.name,
        done: Boolean(nextChecks[checkKey(date, week, day, exercise.id)]),
      })),
    });
    const streak = journalStreak(entries);
    setRewardStreak(streak || null);
  }

  const paywall = (
    <section className="vlv-paywall" aria-label={copy.paywallTitle}>
      <p className="vlv-kicker">{copy.kicker}</p>
      <h2>{copy.paywallTitle}</h2>
      <p>{copy.paywallBody}</p>
      <p className="vlv-annual-note">{look.moveHint}</p>
      <ul>
        {prices.map((price) => {
          const tier = copy.tiers.find((item: { id: string; name: string; detail: string }) => item.id === price.tier);
          return (
            <li key={price.tier} className={price.tier === "proAnnual" ? "is-annual" : undefined}>
              <button type="button" disabled={pendingTier !== null} onClick={() => buy(price.tier)}>
                <strong>{tier?.name}</strong>
                <span>{tier?.detail}</span>
                <em>{pendingTier === price.tier ? copy.checkoutPending : `${copy.checkout} · ${price.formatted}`}</em>
              </button>
            </li>
          );
        })}
      </ul>
      {error ? <p className="vlv-lead-error" role="alert">{error}</p> : null}
      <p className="vlv-annual-note">{copy.dossier.annualNudge}</p>
    </section>
  );

  let paywallShown = false;

  return (
    <div className="vlv-protocol">
      <header className="vlv-mast">
        <p className="vlv-kicker">{copy.kicker}</p>
        <h1 className="vlv-brand">{copy.title}</h1>
        <p className="vlv-hook">{copy.hook}</p>
        <p className="vlv-protocol-lead">{copy.lead}</p>
        {unlocked ? (
          <p className="vlv-protocol-open">
            {copy.unlocked}
            {unlockUntil ? ` ${unlockUntil}` : ""}
          </p>
        ) : null}
      </header>

      <AppearancePicker
        locale={locale}
        gender={selection.gender}
        onChange={setAvatar}
        onGender={(gender) => setPlan((prev) => ({ ...prev, gender }))}
      />

      <ProtocolJournal locale={locale} streak={rewardStreak} />

      <ProtocolDossier
        locale={locale}
        selection={selection}
        rewardStreak={rewardStreak}
        onProfile={setDossier}
        onSelection={setPlan}
      />

      <section className="vlv-protocol-notes">
        <h2>{protocol.ageTitle}</h2>
        <ul>
          {protocol.notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      </section>

      <p className="vlv-protocol-disclaimer">{copy.disclaimer}</p>

      <h2 className="vlv-plan-days" id="plan">
        {copy.dossier.daysTitle}
        {dossier ? ` · ${dossier.code}` : ""}
      </h2>

      {protocol.weeks.map((week) => (
        <section key={week.week} className="vlv-protocol-week" aria-labelledby={`week-${week.week}`}>
          <header>
            <h2 id={`week-${week.week}`}>{week.title}</h2>
            <p>{week.lead}</p>
          </header>
          {week.days.map((day) => {
            const open = unlocked || day.free;
            const showPaywall = !open && !paywallShown;
            if (showPaywall) paywallShown = true;
            const logKey = `${week.week}-${day.day}`;
            return (
              <article key={logKey} className={open ? "vlv-protocol-day" : "vlv-protocol-day is-locked"}>
                <header>
                  <h3>{day.title}</h3>
                  <span>{open ? copy.free : copy.locked}</span>
                </header>
                <div className="vlv-day-body">
                  {day.exercises.map((exercise) => {
                    const dose = applyPersonalDose(exercise, dossier);
                    return (
                    <div key={exercise.id} className="vlv-exercise">
                      <ExerciseMedia
                        key={`${exercise.id}-${avatar.gender}-${selection.gender}-${avatar.skin}-${avatar.hair}-${avatar.outfit}`}
                        diagram={exercise.diagram}
                        name={exercise.name}
                        gender={avatar.gender || selection.gender}
                        avatar={{ ...avatar, gender: avatar.gender || selection.gender }}
                        diagramLabel={copy.diagramLabel}
                        moveHint={look.moveHint}
                      />
                      <div>
                        <h4>{exercise.name}</h4>
                        <dl>
                          <div><dt>{copy.sets}</dt><dd>{dose.sets}</dd></div>
                          <div><dt>{copy.rpe}</dt><dd>{dose.rpe}</dd></div>
                          <div><dt>{copy.rest}</dt><dd>{dose.rest}</dd></div>
                        </dl>
                        <p>{exercise.cue}</p>
                        {open ? (
                          <label className="vlv-check">
                            <input
                              type="checkbox"
                              checked={Boolean(checks[checkKey(activeJournalDate(), week.week, day.day, exercise.id)])}
                              onChange={() => {
                                const date = activeJournalDate();
                                const id = checkKey(date, week.week, day.day, exercise.id);
                                const next = { ...checks, [id]: !checks[id] };
                                setChecks(next);
                                saveDiary(week.week, day.day, day.title, day.exercises, next);
                              }}
                            />
                            <span>{journal.check}</span>
                          </label>
                        ) : null}
                        {dose.reasons.includes("sleep") ? <p className="vlv-adjust">{copy.dossier.adjustSleep}</p> : null}
                        {dose.reasons.includes("bmi") ? <p className="vlv-adjust">{copy.dossier.adjustBmi}</p> : null}
                      </div>
                    </div>
                    );
                  })}
                </div>
                {showPaywall ? paywall : null}
              </article>
            );
          })}
        </section>
      ))}

      <p className="vlv-protocol-disclaimer">{copy.disclaimer}</p>
    </div>
  );
}
