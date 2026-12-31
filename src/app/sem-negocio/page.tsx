import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getBusinessContext } from "@/modules/identity/server/context";
import { SignOutButton } from "@/modules/identity/ui/sign-out-button";

export const metadata: Metadata = { title: "Sem negócio" };

export default async function NoBusinessPage() {
  if ((await getBusinessContext()).status !== "no-business") redirect("/");

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-start justify-center gap-4 p-6">
      <h1 className="text-3xl font-semibold tracking-tight">Você não participa deste negócio</h1>
      <p className="text-ink-soft">
        Peça ao administrador para incluir você. Depois, saia e entre de novo para liberar o acesso.
      </p>
      <SignOutButton />
    </main>
  );
}
