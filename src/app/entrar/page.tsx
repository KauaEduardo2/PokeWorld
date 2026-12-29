import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getBusinessContext } from "@/modules/identity/server/context";
import { SignInForm } from "@/modules/identity/ui/sign-in-form";
import { Scene } from "@/shared/ui/scene";

export const metadata: Metadata = { title: "Entrar" };

export default async function SignInPage() {
  if ((await getBusinessContext()).status !== "signed-out") redirect("/");

  return (
    <main className="grid min-h-dvh gap-3 p-3 md:grid-cols-[1.2fr_1fr]">
      <Scene className="min-h-48" />
      <div className="mx-auto flex w-full max-w-sm flex-col justify-center px-4 py-10">
        <h1 className="text-4xl font-semibold tracking-tight">PokéWorld</h1>
        <p className="mt-2 text-ink-soft">Entre para cuidar dos seus decks e vendas.</p>
        <SignInForm />
      </div>
    </main>
  );
}
