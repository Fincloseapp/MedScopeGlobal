"use client";

import Image from "next/image";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { protocolCopy } from "@/lib/protocols/copy";
import type { ProtocolGender, ProtocolSelection } from "@/lib/protocols/build";
import { readAvatarStored } from "@/lib/protocols/avatar";
import {
  ageBand,
  awardBadge,
  buildDossier,
  readBadges,
  readStoredProfile,
  writeStoredProfile,
  type BodyDossier,
  type BodyProfile,
} from "@/lib/protocols/profile";

const BADGES = [1, 3, 7, 14] as const;

const EMPTY: BodyProfile = {
  heightCm: 170,
  weightKg: 75,
  targetKg: 72,
  ageYears: 45,
  sex: "female",
  activity: "moderate",
  shape: "balanced",
  work: "desk",
  sleepHours: 7,
  aim: "",
};

export function ProtocolDossier({
  locale,
  selection,
  rewardStreak,
  onProfile,
  onSelection,
}: {
  locale: string;
  selection: ProtocolSelection;
  rewardStreak: number | null;
  onProfile: (dossier: BodyDossier | null) => void;
  onSelection: (selection: ProtocolSelection | ((prev: ProtocolSelection) => ProtocolSelection)) => void;
}) {
  const pack = protocolCopy(locale);
  const copy = pack.dossier;
  const [draft, setDraft] = useState<BodyProfile>({ ...EMPTY, sex: selection.gender });
  const [dossier, setDossier] = useState<BodyDossier | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [badges, setBadges] = useState<number[]>([]);
  const [fresh, setFresh] = useState<number | null>(null);

  useEffect(() => {
    const stored = readStoredProfile();
    // Prefer Flow avatar gender when present — selection may still be the baked female on first paint.
    // An empty dossier must not replace the URL age (60+ landing links) with the form default of 45.
    const look = readAvatarStored();
    const sex = look?.gender ?? selection.gender;
    const years = selection.age === "18-39" ? 30 : selection.age === "60+" ? 65 : 45;
    const next = stored ? { ...stored, sex } : { ...EMPTY, sex, ageYears: years };
    setDraft(next);
    const built = buildDossier(next);
    setDossier(stored ? built : null);
    onProfile(stored ? built : null);
    if (stored && built?.age && built.age !== selection.age) {
      onSelection((prev) => ({ ...prev, age: built.age! }));
    }
    if (sex !== selection.gender) {
      onSelection((prev) => ({ ...prev, gender: sex }));
    }
    setBadges(readBadges());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setDraft((current) => {
      if (current.sex === selection.gender) return current;
      const next = { ...current, sex: selection.gender };
      // Persist sex with the look so dossier and Flow stay aligned.
      if (readStoredProfile()) writeStoredProfile(next);
      return next;
    });
  }, [selection.gender]);

  useEffect(() => {
    if (rewardStreak == null) return;
    const mark = awardBadge(rewardStreak);
    setBadges(readBadges());
    if (mark) setFresh(mark);
  }, [rewardStreak]);

  function setNumber<K extends "heightCm" | "weightKg" | "targetKg" | "ageYears" | "sleepHours">(
    key: K,
    value: string
  ) {
    const trimmed = value.trim();
    if (!trimmed) {
      setDraft((current) => ({ ...current, [key]: Number.NaN }));
      return;
    }
    const parsed = Number(trimmed.replace(",", "."));
    setDraft((current) => ({ ...current, [key]: parsed }));
    if (key === "ageYears" && Number.isFinite(parsed)) {
      const band = ageBand(parsed);
      if (band && band !== selection.age) {
        onSelection((prev) => ({ ...prev, age: band }));
      }
    }
  }

  function save(event: FormEvent) {
    event.preventDefault();
    const aim = draft.aim.trim().slice(0, 160);
    const profile = { ...draft, aim, sex: draft.sex };
    const built = buildDossier(profile);
    if (!built) {
      setError(copy.invalid);
      setDossier(null);
      onProfile(null);
      return;
    }
    setError(null);
    writeStoredProfile(profile);
    setDossier(built);
    onProfile(built);
    if (built.age) {
      onSelection((prev) => ({ ...prev, gender: profile.sex, age: built.age! }));
    }
  }

  const freshBadge = fresh ? copy.badge[String(fresh) as "1" | "3" | "7" | "14"] : null;

  return (
    <section className="vlv-dossier" aria-labelledby="vlv-dossier-title">
      <header>
        <p className="vlv-kicker">{copy.moduleKicker}</p>
        <h2 id="vlv-dossier-title">{copy.moduleTitle}</h2>
        <p>{copy.moduleBody}</p>
      </header>

      <form className="vlv-dossier-form" onSubmit={save}>
        <h3>{copy.formTitle}</h3>
        <p>{copy.formLead}</p>
        <div className="vlv-dossier-grid">
          <label>
            {copy.height}
            <input inputMode="decimal" value={Number.isFinite(draft.heightCm) ? draft.heightCm : ""} onChange={(event) => setNumber("heightCm", event.target.value)} />
          </label>
          <label>
            {copy.weight}
            <input inputMode="decimal" value={Number.isFinite(draft.weightKg) ? draft.weightKg : ""} onChange={(event) => setNumber("weightKg", event.target.value)} />
          </label>
          <label>
            {copy.target}
            <input inputMode="decimal" value={Number.isFinite(draft.targetKg) ? draft.targetKg : ""} onChange={(event) => setNumber("targetKg", event.target.value)} />
          </label>
          <label>
            {copy.age}
            <input inputMode="numeric" value={Number.isFinite(draft.ageYears) ? draft.ageYears : ""} onChange={(event) => setNumber("ageYears", event.target.value)} />
          </label>
          {ageBand(draft.ageYears) ? (
            <p className="vlv-age-lock">
              {pack.filters.age}: {pack.age[ageBand(draft.ageYears)!]} — {pack.ageTitle[ageBand(draft.ageYears)!]}
            </p>
          ) : null}
          <label>
            {copy.sleep}
            <input inputMode="decimal" value={Number.isFinite(draft.sleepHours) ? draft.sleepHours : ""} onChange={(event) => setNumber("sleepHours", event.target.value)} />
          </label>
        </div>
        <Choice
          legend={pack.filters.gender}
          value={draft.sex}
          options={["female", "male"] as ProtocolGender[]}
          labels={[pack.gender.female, pack.gender.male]}
          onChange={(gender) => {
            setDraft((current) => ({ ...current, sex: gender }));
            onSelection((prev) => ({ ...prev, gender }));
          }}
        />
        <Choice
          legend={pack.filters.env}
          value={selection.env}
          options={["bodyweight", "dumbbells", "gym"]}
          labels={[pack.env.bodyweight, pack.env.dumbbells, pack.env.gym]}
          onChange={(env) => onSelection((prev) => ({ ...prev, env }))}
        />
        <Choice
          legend={pack.filters.goal}
          value={selection.goal}
          options={["longevity", "spine", "vo2"]}
          labels={[pack.goal.longevity, pack.goal.spine, pack.goal.vo2]}
          onChange={(goal) => onSelection((prev) => ({ ...prev, goal }))}
        />
        <Choice legend={copy.activity} value={draft.activity} options={["low", "moderate", "high"]} labels={[copy.activityLow, copy.activityModerate, copy.activityHigh]} onChange={(activity) => setDraft((current) => ({ ...current, activity }))} />
        <Choice legend={copy.shape} value={draft.shape} options={["narrow", "balanced", "wider"]} labels={[copy.shapeNarrow, copy.shapeBalanced, copy.shapeWider]} onChange={(shape) => setDraft((current) => ({ ...current, shape }))} />
        <Choice legend={copy.work} value={draft.work} options={["desk", "mixed", "physical"]} labels={[copy.workDesk, copy.workMixed, copy.workPhysical]} onChange={(work) => setDraft((current) => ({ ...current, work }))} />
        <label className="vlv-dossier-aim">
          {copy.aim}
          <input maxLength={160} placeholder={copy.aimPlaceholder} value={draft.aim} onChange={(event) => setDraft((current) => ({ ...current, aim: event.target.value }))} />
        </label>
        <button type="submit">{copy.save}</button>
        {error ? <p role="alert">{error}</p> : null}
      </form>

      {dossier ? <DossierSheet copy={copy} dossier={dossier} /> : <p className="vlv-dossier-wait">{copy.awaiting}</p>}

      <section className="vlv-rewards" aria-label={copy.rewardTitle}>
        <h3>{copy.rewardTitle}</h3>
        <p>{copy.rewardBody}</p>
        {freshBadge ? (
          <article className="vlv-reward-fresh">
            <Medal value={fresh ?? 1} />
            <div>
              <strong>{freshBadge.name}</strong>
              <p>{freshBadge.detail}</p>
            </div>
          </article>
        ) : null}
        <ol>
          {BADGES.map((mark) => {
            const item = copy.badge[String(mark) as "1" | "3" | "7" | "14"];
            const owned = badges.includes(mark);
            return (
              <li key={mark} className={owned ? "is-earned" : undefined}>
                <Medal value={mark} muted={!owned} />
                <div>
                  <strong>{item.name}</strong>
                  <p>{item.detail}</p>
                </div>
              </li>
            );
          })}
        </ol>
      </section>
    </section>
  );
}

function Choice<T extends string>({
  legend,
  value,
  options,
  labels,
  onChange,
}: {
  legend: string;
  value: T;
  options: T[];
  labels: string[];
  onChange: (value: T) => void;
}) {
  return (
    <fieldset>
      <legend>{legend}</legend>
      {options.map((option, index) => (
        <button key={option} type="button" aria-pressed={value === option} onClick={() => onChange(option)}>
          {labels[index]}
        </button>
      ))}
    </fieldset>
  );
}

function DossierSheet({
  copy,
  dossier,
}: {
  copy: ReturnType<typeof protocolCopy>["dossier"];
  dossier: BodyDossier;
}) {
  const bmiLabel = copy.bands[dossier.band === "under" ? "under" : dossier.band === "range" ? "range" : dossier.band === "over" ? "over" : "high"];
  const direction =
    dossier.direction === "lose" ? copy.directionLose : dossier.direction === "gain" ? copy.directionGain : copy.directionHold;
  const marker = Math.min(100, Math.max(0, ((dossier.bmi - 15) / 25) * 100));
  const maxKcal = Math.max(dossier.tdee, dossier.suggested, 1);
  const notes = useMemo(() => {
    const rows = dossier.notes.map((id) => copy.note[id]);
    if (dossier.profile.aim) rows.push(copy.aimLine.replace("{aim}", dossier.profile.aim));
    return rows;
  }, [copy, dossier]);

  return (
    <article className="vlv-dossier-sheet">
      <header>
        <p className="vlv-kicker">{copy.codeLabel}</p>
        <h3>{dossier.code}</h3>
        <p>{copy.uniqueBody.replace("{code}", dossier.code)}</p>
      </header>
      <div className="vlv-dossier-visual">
        <figure className="vlv-dossier-photo" aria-label={copy.figureCaption}>
          <Image
            src={
              dossier.profile.sex === "female"
                ? "/assets/vialongevita/protocols/exercises/female/squat-panel.jpg"
                : "/assets/vialongevita/protocols/exercises/squat-panel.jpg"
            }
            alt={copy.figureCaption}
            width={208}
            height={224}
            className="vlv-dossier-photo-img"
            unoptimized
          />
          <figcaption>{dossier.bmi.toFixed(1)}</figcaption>
        </figure>
        <div>
          <p className="vlv-figure-caption">{copy.figureCaption}</p>
          <dl>
            <div>
              <dt>{copy.bmi}</dt>
              <dd>
                {dossier.bmi.toFixed(1)} · {bmiLabel}
              </dd>
            </div>
            <div>
              <dt>{copy.spend}</dt>
              <dd>
                {dossier.tdee} {copy.kcal}
              </dd>
            </div>
            <div>
              <dt>{copy.intake}</dt>
              <dd>
                {dossier.suggested} {copy.kcal}
              </dd>
            </div>
          </dl>
          <div className="vlv-bmi-track" aria-hidden="true">
            <span style={{ left: `${marker}%` }} />
          </div>
          <div className="vlv-kcal-bars" aria-hidden="true">
            <span style={{ width: `${(dossier.tdee / maxKcal) * 100}%` }} />
            <span style={{ width: `${(dossier.suggested / maxKcal) * 100}%` }} />
          </div>
        </div>
      </div>
      <p>{copy.bmiNote}</p>
      <h4>{copy.energyTitle}</h4>
      <p>{copy.energyBody}</p>
      <p>{direction}</p>
      <h4>{copy.notesTitle}</h4>
      <ul>
        {notes.map((note) => (
          <li key={note}>{note}</li>
        ))}
      </ul>
      <h4>{copy.plateTitle}</h4>
      <p>{copy.plateBody}</p>
      <div className="vlv-plate" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
      <ul>
        {copy.meals.map((meal) => (
          <li key={meal}>{meal}</li>
        ))}
      </ul>
      <p>{copy.protein.replace("{n}", String(dossier.proteinG))}</p>
    </article>
  );
}

function Medal({ value, muted = false }: { value: number; muted?: boolean }) {
  return (
    <svg className={muted ? "vlv-medal is-muted" : "vlv-medal"} viewBox="0 0 72 84" aria-hidden="true">
      <path d="M24 4 L36 28 L48 4" fill="none" stroke="#8a6a2f" strokeWidth="3" />
      <circle cx="36" cy="50" r="22" fill={muted ? "none" : "#1c140c"} stroke="#8a6a2f" strokeWidth="2" />
      <text x="36" y="56" textAnchor="middle" fontSize="16" fill={muted ? "#8a6a2f" : "#f6f1e7"} fontFamily="Georgia, serif">
        {value}
      </text>
    </svg>
  );
}
