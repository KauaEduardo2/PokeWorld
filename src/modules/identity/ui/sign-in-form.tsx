"use client";

import { useRef, useState } from "react";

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

const field =
  "mt-2 block min-h-12 w-full rounded-2xl border border-[#8b919d] bg-white px-4 text-base aria-invalid:border-danger";

export function SignInForm() {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const passwordRef = useRef<HTMLInputElement>(null);

  async function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setError(null);

    const failure = await signIn(form);
    if (!failure) {
      // Carga completa: descarta qualquer dado que o navegador guardou antes do login.
      window.location.replace("/");
      return;
    }
    setError(failure);
    setPending(false);
    passwordRef.current?.select();
  }

  return (
    // method="post": se enviado antes de o script carregar, a senha não vai parar no endereço da página.
    <form method="post" onSubmit={handleSubmit} className="mt-8 space-y-5">
      <div>
        <label htmlFor="email" className="font-medium">
          E-mail
        </label>
        <input id="email" name="email" type="email" required autoComplete="username" className={field} />
      </div>
      <div>
        <label htmlFor="password" className="font-medium">
          Senha
        </label>
        <input
          ref={passwordRef}
          id="password"
          name="password"
          type="password"
          required
          autoComplete="current-password"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "sign-in-error" : undefined}
          className={field}
        />
      </div>
      {error && (
        <p id="sign-in-error" role="alert" className="text-danger">
          {error}
        </p>
      )}
      <button type="submit" disabled={pending} className="btn-primary w-full">
        {pending ? "Entrando" : "Entrar"}
      </button>
    </form>
  );
}
