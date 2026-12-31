import { useRef, useState } from "react";

const MESSAGE_MS = 2400;

/** `loud` também aparece na tela; o resto só é lido em voz alta. */
export type Message = { text: string; loud: boolean };
const silence: Message = { text: "", loud: false };

/** Aviso que some sozinho. Um novo toma o lugar do anterior. */
export function useMessage() {
  const [message, setMessage] = useState(silence);
  const timer = useRef<number>(undefined);
  function say(text: string, loud = true) {
    window.clearTimeout(timer.current);
    setMessage({ text, loud });
    timer.current = window.setTimeout(() => setMessage(silence), MESSAGE_MS);
  }
  return { message, say };
}
