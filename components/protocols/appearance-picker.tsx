"use client";

import { useEffect, useRef, useState } from "react";
import { FlowIdlePreview } from "@/components/protocols/flow-figure";
import {
  defaultAvatarFor,
  type FlowAvatar,
  type HairColor,
  type OutfitTone,
  type SkinTone,
  HAIR_HEX,
  OUTFIT_HEX,
  SKIN_HEX,
  readAvatarStored,
  writeAvatar,
} from "@/lib/protocols/avatar";
import { avatarCopy } from "@/lib/protocols/avatar-copy";
import type { ProtocolGender } from "@/lib/protocols/build";

const SKINS = Object.keys(SKIN_HEX) as SkinTone[];
const HAIRS = Object.keys(HAIR_HEX) as HairColor[];
const OUTFITS = Object.keys(OUTFIT_HEX) as OutfitTone[];

export function AppearancePicker({
  locale,
  gender,
  onChange,
  onGender,
}: {
  locale: string;
  gender: ProtocolGender;
  onChange: (avatar: FlowAvatar) => void;
  onGender: (gender: ProtocolGender) => void;
}) {
  const copy = avatarCopy(locale);
  const [avatar, setAvatar] = useState<FlowAvatar>(() => defaultAvatarFor(gender));
  const [open, setOpen] = useState(true);
  /** Gender we last pushed to the plan — ignore stale plan echoes until plan catches up. */
  const pendingGender = useRef<ProtocolGender | null>(null);
  const planGender = useRef(gender);
  planGender.current = gender;
  const onChangeRef = useRef(onChange);
  const onGenderRef = useRef(onGender);
  onChangeRef.current = onChange;
  onGenderRef.current = onGender;

  function commit(patch: Partial<FlowAvatar>, opts?: { close?: boolean; pushGender?: boolean }) {
    setAvatar((current) => {
      const next: FlowAvatar = { ...current, ...patch };
      writeAvatar(next);
      onChangeRef.current(next);
      if (opts?.pushGender || next.gender !== planGender.current) {
        pendingGender.current = next.gender;
        onGenderRef.current(next.gender);
      }
      return next;
    });
    if (opts?.close) setOpen(false);
  }

  useEffect(() => {
    const stored = readAvatarStored();
    // Prefer persisted look always — never let a remount's default female wipe a chosen male.
    const next: FlowAvatar = stored ? stored : defaultAvatarFor(planGender.current);
    setAvatar(next);
    setOpen(!next.ready);
    onChangeRef.current(next);
    if (next.gender !== planGender.current) {
      pendingGender.current = next.gender;
      onGenderRef.current(next.gender);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- hydrate once

  // Echo plan → avatar only when gender changed elsewhere (dossier), not from our own commit
  // and not from a stale remount still carrying the baked default.
  useEffect(() => {
    if (pendingGender.current != null) {
      if (gender !== pendingGender.current) return;
      pendingGender.current = null;
      return;
    }
    setAvatar((current) => {
      if (current.gender === gender) return current;
      const look = defaultAvatarFor(gender);
      const next = { ...current, gender: look.gender, hair: look.hair, outfit: look.outfit, skin: look.skin };
      writeAvatar(next);
      onChangeRef.current(next);
      return next;
    });
  }, [gender]);

  return open ? (
    <section className="vlv-look" aria-labelledby="vlv-look-title">
      <div className="vlv-look-preview">
        <FlowIdlePreview
          key={`preview-${avatar.gender}-${avatar.skin}-${avatar.hair}-${avatar.outfit}`}
          avatar={avatar}
          gender={avatar.gender}
          label={copy.title}
        />
      </div>
      <div className="vlv-look-copy">
        <p className="vlv-kicker">{copy.kicker}</p>
        <h2 id="vlv-look-title">{copy.title}</h2>
        <p>{copy.lead}</p>

        <fieldset>
          <legend>{copy.gender}</legend>
          {(["female", "male"] as ProtocolGender[]).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={avatar.gender === value}
              onClick={() => {
                const look = defaultAvatarFor(value);
                commit(
                  { gender: look.gender, hair: look.hair, outfit: look.outfit, skin: look.skin },
                  { pushGender: true }
                );
              }}
            >
              {value === "female" ? copy.female : copy.male}
            </button>
          ))}
        </fieldset>

        <Swatch
          legend={copy.skin}
          options={SKINS}
          labels={SKINS.map((id) => copy.skins[id])}
          colors={SKINS.map((id) => SKIN_HEX[id])}
          value={avatar.skin}
          onChange={(skin) => commit({ skin })}
        />
        <Swatch
          legend={copy.hair}
          options={HAIRS}
          labels={HAIRS.map((id) => copy.hairs[id])}
          colors={HAIRS.map((id) => HAIR_HEX[id])}
          value={avatar.hair}
          onChange={(hair) => commit({ hair })}
        />
        <Swatch
          legend={copy.outfit}
          options={OUTFITS}
          labels={OUTFITS.map((id) => copy.outfits[id])}
          colors={OUTFITS.map((id) => OUTFIT_HEX[id])}
          value={avatar.outfit}
          onChange={(outfit) => commit({ outfit })}
        />

        <button
          type="button"
          className="vlv-look-save"
          onClick={() => commit({ ready: true }, { close: true, pushGender: true })}
        >
          {copy.save}
        </button>
      </div>
    </section>
  ) : (
    <div className="vlv-look is-collapsed">
      <FlowIdlePreview
        key={`mini-${avatar.gender}-${avatar.skin}-${avatar.hair}-${avatar.outfit}`}
        avatar={avatar}
        gender={avatar.gender}
        label={copy.title}
      />
      <div>
        <p className="vlv-kicker">{copy.kicker}</p>
        <p className="vlv-look-mini">
          {avatar.gender === "female" ? copy.female : copy.male}
        </p>
        <button type="button" className="vlv-look-edit" onClick={() => setOpen(true)}>
          {copy.edit}
        </button>
      </div>
    </div>
  );
}

function Swatch<T extends string>({
  legend,
  options,
  labels,
  colors,
  value,
  onChange,
}: {
  legend: string;
  options: T[];
  labels: string[];
  colors: string[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <fieldset className="vlv-look-swatch">
      <legend>{legend}</legend>
      {options.map((option, index) => (
        <button
          key={option}
          type="button"
          className="vlv-swatch"
          aria-label={labels[index]}
          aria-pressed={value === option}
          title={labels[index]}
          style={{ background: colors[index] }}
          onClick={() => onChange(option)}
        />
      ))}
    </fieldset>
  );
}
