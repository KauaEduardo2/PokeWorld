"use client";

import { useRef, useState } from "react";
import { PokeBall } from "@/shared/ui/poke-ball";
import { EntryScreen } from "./entry-screen";
import { SignInForm } from "./sign-in-form";
import styles from "./sign-in-screen.module.css";
import { Team, type TeamHandle } from "./team";

/** O grupo reage ao que acontece no formulário, mas nunca sabe o que foi digitado. */
export function SignInScreen() {
  const team = useRef<TeamHandle>(null);
  const [lookAway, setLookAway] = useState(false);
  const [entering, setEntering] = useState(false);

  return (
    <EntryScreen team={<Team ref={team} lookAway={lookAway} />}>
      <h1 className="sr-only">Entrar no PokéWorld</h1>
      <p className="hidden text-ink-soft beside:tall:block">Entre para cuidar dos seus decks e vendas.</p>
      <SignInForm
        onPasswordUse={setLookAway}
        onRefused={() => team.current?.shakeHeads()}
        onEntered={() => {
          team.current?.cheer();
          setEntering(true);
        }}
      />
      {/* Cobre a tela enquanto o Painel carrega; não o atrasa. */}
      {entering && (
        <div aria-hidden="true" data-opening className={styles.opening}>
          <PokeBall className={styles.ball} />
        </div>
      )}
    </EntryScreen>
  );
}
