import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getBusinessContext } from "@/modules/identity/server/context";
import { SignInScreen } from "@/modules/identity/ui/sign-in-screen";

export const metadata: Metadata = { title: "Entrar" };

export default async function SignInPage() {
  if ((await getBusinessContext()).status !== "signed-out") redirect("/");

  return <SignInScreen />;
}
