"use client";

import { useEffect, useRef, useState } from "react";
import { FormField } from "@/shared/ui/form-field";

const messages: Record<number, string> = {
  400: "Confira o e-mail e a senha.",
  401: "E-mail ou senha incorretos.",
  403: "Acesso negado. Abra o sistema pelo endereço configurado.",
  429: "Muitas tentativas. Aguarde um minuto e tente de novo.",
};

async function signIn(form: FormData): Promise<string | null> {
  try {
    const response = await fetch("/api/auth/sign-in/email", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: form.get("email"), password: form.get("password") }),
    });
    if (response.ok) return null;
    return messages[response.status] ?? "O sistema não conseguiu responder. Confira se o MySQL está ligado no XAMPP.";
  } catch {
    return "Sem conexão com o sistema. Confira se ele está aberto e tente de novo.";
  }
}

type SignInFormProps = {
  /** O campo da senha entrou ou saiu de uso. O que foi digitado nunca sai daqui. */
  onPasswordUse: (inUse: boolean) => void;
  onRefused: () => void;
  onEntered: () => void;
};

export function SignInForm({ onPasswordUse, onRefused, onEntered }: SignInFormProps) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const passwordRef = useRef<HTMLInputElement>(null);

  // Quem já estava no campo antes de o script carregar não dispara o onFocus.
  useEffect(() => {
    if (document.activeElement === passwordRef.current) onPasswordUse(true);
  }, [onPasswordUse]);

  async function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setError(null);

    const failure = await signIn(form);
    if (!failure) {
      // Carga completa: descarta qualquer dado que o navegador guardou antes do login.
      window.location.replace("/");
      onEntered();
      return;
    }
    setError(failure);
    setPending(false);
    passwordRef.current?.select();
    onRefused();
  }

  return (
    // method="post": se enviado antes de o script carregar, a senha não vai parar no endereço da página.
    <form method="post" onSubmit={handleSubmit} className="space-y-4 beside:tall:mt-6">
      <FormField label="E-mail">
        {(field) => (
          <input {...field} name="email" type="email" required autoComplete="username" className="field w-full" />
        )}
      </FormField>
      <FormField label="Senha" error={error}>
        {(field) => (
          <input
            {...field}
            ref={passwordRef}
            name="password"
            type="password"
            required
            autoComplete="current-password"
            onFocus={() => onPasswordUse(true)}
            onBlur={() => onPasswordUse(false)}
            className="field w-full"
          />
        )}
      </FormField>
      <button type="submit" disabled={pending} className="btn-primary w-full">
        {pending ? "Entrando" : "Entrar"}
      </button>
    </form>
  );
}
