import { Celebration } from "@/modules/badges/ui/celebration";
import { loadCatalog } from "@/modules/catalog/server/catalog";
import { ClimateProvider } from "@/modules/dashboard/ui/climate";
import { requireBusinessContext } from "@/modules/identity/server/context";
import { SignOutButton } from "@/modules/identity/ui/sign-out-button";
import { readMascot } from "@/modules/mascot/server/mascot";
import { MenuPartner } from "@/modules/mascot/ui/partner";
import { recentSince } from "@/modules/sales/domain/sale";
import { countOlderSales, listRecentSales } from "@/modules/sales/server/read-sales";
import { WorkspaceProvider } from "@/modules/workspace/store";
import { businessDay } from "@/shared/date";
import { toTable } from "@/shared/table";
import { Logo } from "@/shared/ui/logo";
import { MainNav } from "@/shared/ui/main-nav";
import { menuCornerId } from "@/shared/ui/menu-corner";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const business = await requireBusinessContext();
  const today = businessDay();
  const since = recentSince(today);
  const [catalog, sales, older, mascot] = await Promise.all([
    loadCatalog(business),
    listRecentSales(business, since),
    countOlderSales(business, since),
    readMascot(business),
  ]);

  return (
    <WorkspaceProvider data={{ ...catalog, cards: toTable(catalog.cards), sales, older, today }}>
      <ClimateProvider>
        {/* `--chrome`: o que o cabeçalho e as margens tiram da altura, para as páginas que ocupam a tela sem rolar. */}
        <div className="[--chrome:10.75rem] md:[--chrome:1.5rem] md:grid md:min-h-dvh md:grid-cols-[208px_minmax(0,1fr)]">
          <header className="flex flex-wrap items-center gap-x-3 px-3 pt-3 md:sticky md:top-0 md:h-dvh md:flex-col md:flex-nowrap md:items-stretch md:px-4 md:py-7">
            <div className="mr-auto px-3 md:mr-0 md:mb-6">
              <Logo className="h-12 w-auto md:h-auto md:w-full" />
            </div>
            <MainNav />
            <div className="md:mt-auto">
              {/* Uma página pode pôr aqui o próprio enfeite, no lugar do parceiro. */}
              <div id={menuCornerId} className="peer hidden md:tall:block" />
              <MenuPartner mascot={mascot} />
              <SignOutButton />
            </div>
          </header>
          <main className="p-3 md:pr-6">
            {catalog.cards.length === 0 && (
              <p className="panel-warning mb-3">O catálogo de cartas está vazio. Rode npm run cards:sync.</p>
            )}
            {children}
          </main>
        </div>
        <Celebration mascot={mascot} />
      </ClimateProvider>
    </WorkspaceProvider>
  );
}
