"use client";

import { useEffect, useRef, useState } from "react";

const QUIET_MS = 700;

/** Texto para uma região `role="status"`, lido em voz alta quando os toques param; quem vê já tem o número. */
export function useSpoken() {
  const [spoken, setSpoken] = useState("");
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  function say(text: string) {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setSpoken(text), QUIET_MS);
  }
  return [spoken, say] as const;
}
