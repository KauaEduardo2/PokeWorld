"use client";

import { Logo } from "@/shared/ui/logo";
import styles from "./entry-screen.module.css";
import { Scenery } from "./scenery";
import { useKeyboardHeight } from "./use-browser";

type EntryScreenProps = {
  /** Quem aparece no campo. Sem ninguém, ele fica parado. */
  team?: React.ReactNode;
  children: React.ReactNode;
};

/** Telas de quem ainda não está no sistema: o campo de um lado e o papel com a logo do outro. */
export function EntryScreen({ team, children }: EntryScreenProps) {
  const keyboard = useKeyboardHeight();

  return (
    <main
      className={styles.screen}
      data-keyboard={keyboard > 0 || undefined}
      style={{ "--keyboard": `${keyboard}px` } as React.CSSProperties}
    >
      <Scenery className={styles.scene}>{team}</Scenery>
      <div aria-hidden="true" className={styles.backdrop}>
        <div data-curve className={styles.curve} />
      </div>
      <div className={styles.paper}>
        <div className={styles.content}>
          <Logo className={styles.logo} />
          {children}
        </div>
      </div>
    </main>
  );
}
