import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getBusinessContext } from "@/modules/identity/server/context";
import { EntryScreen } from "@/modules/identity/ui/entry-screen";
import { SignOutButton } from "@/modules/identity/ui/sign-out-button";

export const metadata: Metadata = { title: "Sem negócio" };

export default async function NoBusinessPage() {
  if ((await getBusinessContext()).status !== "no-business") redirect("/");

  return (
    <EntryScreen>
      <h1 className="text-3xl font-semibold tracking-tight">Você não participa deste negócio</h1>
      <p className="my-4 text-ink-soft">
        Peça ao administrador para incluir você. Depois, saia e entre de novo para liberar o acesso.
      </p>
      <SignOutButton />
    </EntryScreen>
  );
}
