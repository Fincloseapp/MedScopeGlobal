"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import {
  defaultAvatarFor,
  type FlowAvatar,
  readAvatarStored,
  writeAvatar,
} from "@/lib/protocols/avatar";
import { avatarCopy } from "@/lib/protocols/avatar-copy";
import type { ProtocolGender } from "@/lib/protocols/build";
import "./exercise-sheets.css";

const PREVIEW_SRC = "/assets/vialongevita/protocols/exercises/squat-panel.jpg";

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
      if (opts?.pushGender && next.gender !== planGender.current) {
        pendingGender.current = next.gender;
        onGenderRef.current(next.gender);
      }
      return next;
    });
    if (opts?.close) setOpen(false);
  }

  useEffect(() => {
    const stored = readAvatarStored();
    const next: FlowAvatar = stored ? stored : defaultAvatarFor(planGender.current);
    setAvatar(next);
    setOpen(!next.ready);
    onChangeRef.current(next);
    if (next.gender !== planGender.current) {
      pendingGender.current = next.gender;
      onGenderRef.current(next.gender);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- hydrate once

  useEffect(() => {
    if (pendingGender.current != null) {
      if (gender !== pendingGender.current) return;
      pendingGender.current = null;
      return;
    }
    setAvatar((current) => {
      if (current.gender === gender) return current;
      const look = defaultAvatarFor(gender);
      const next = { ...current, gender: look.gender };
      writeAvatar(next);
      onChangeRef.current(next);
      return next;
    });
  }, [gender]);

  return open ? (
    <section className="vlv-look" aria-labelledby="vlv-look-title">
      <div className="vlv-look-preview">
        <figure className="vlv-sheet-figure is-mini">
          <div className="vlv-sheet-frame">
            <Image
              src={PREVIEW_SRC}
              alt={copy.title}
              width={520}
              height={560}
              className="vlv-sheet-img"
              unoptimized
            />
          </div>
        </figure>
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
                commit({ gender: look.gender }, { pushGender: true });
              }}
            >
              {value === "female" ? copy.female : copy.male}
            </button>
          ))}
        </fieldset>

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
      <figure className="vlv-sheet-figure is-mini">
        <div className="vlv-sheet-frame">
          <Image
            src={PREVIEW_SRC}
            alt={copy.title}
            width={520}
            height={560}
            className="vlv-sheet-img"
            unoptimized
          />
        </div>
      </figure>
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
