"use client";

import { useState } from "react";

export function SignOutButton() {
  const [failed, setFailed] = useState(false);

  async function handleClick() {
    setFailed(false);
    try {
      const response = await fetch("/api/auth/sign-out", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{}",
      });
      if (!response.ok) throw new Error(`status ${response.status}`);
      window.sessionStorage.clear(); // rascunhos desta pessoa não ficam para a próxima
      window.location.replace("/entrar");
    } catch {
      setFailed(true);
    }
  }

  return (
    <>
      <button
        type="button"
        data-leaves-page
        onClick={handleClick}
        className="min-h-11 cursor-pointer rounded-full px-3 text-ink-soft transition-colors hover:text-ink"
      >
        Sair
      </button>
      {failed && (
        <p role="alert" className="px-3 text-sm text-danger">
          Não foi possível sair. Tente de novo.
        </p>
      )}
    </>
  );
}
