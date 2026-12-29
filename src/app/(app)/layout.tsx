import { ClimateProvider, Companion } from "@/modules/dashboard/ui/climate";
import { ExampleProvider } from "@/modules/example/store";
import { requireBusinessContext } from "@/modules/identity/server/context";
import { SignOutButton } from "@/modules/identity/ui/sign-out-button";
import { MainNav } from "@/shared/ui/main-nav";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { businessName } = await requireBusinessContext();

  return (
    <ExampleProvider>
      <ClimateProvider>
        <div className="md:grid md:min-h-dvh md:grid-cols-[208px_minmax(0,1fr)]">
          <header className="flex flex-wrap items-center gap-x-3 px-3 pt-3 md:sticky md:top-0 md:h-dvh md:flex-col md:flex-nowrap md:items-stretch md:px-4 md:py-7">
            <div className="mr-auto min-w-0 px-3 md:mr-0 md:mb-6">
              <p className="text-lg font-semibold tracking-tight">PokéWorld</p>
              <p className="truncate text-sm text-ink-soft">{businessName}</p>
            </div>
            <MainNav />
            <div className="md:mt-auto">
              <Companion />
              <SignOutButton />
            </div>
          </header>
          <main className="p-3 md:pr-6">
            <p className="mb-3 px-3 text-sm text-ink-soft">
              <strong className="font-semibold text-ink">Dados de exemplo.</strong> Vendas, clientes e valores são inventados. Pode mexer à vontade: nada é
              gravado, e recarregar a página desfaz tudo.
            </p>
            {children}
          </main>
        </div>
      </ClimateProvider>
    </ExampleProvider>
  );
}
