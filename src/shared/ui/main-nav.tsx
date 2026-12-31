"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { PokeBall } from "./poke-ball";

const items = [
  { href: "/", label: "Painel" },
  { href: "/vendas", label: "Vendas" },
  { href: "/estoque", label: "Estoque" },
  { href: "/cartas", label: "Cartas" },
  { href: "/wishlist", label: "Wishlist" },
  { href: "/deck-builder", label: "Deck Builder" },
];

export function MainNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Principal" className="order-last w-full md:order-none">
      <ul className="grid grid-cols-3 md:flex md:flex-col">
        {items.map(({ href, label }) => (
          <li key={href}>
            <Link
              href={href}
              aria-current={pathname === href ? "page" : href !== "/" && pathname.startsWith(`${href}/`) ? "true" : undefined}
              className="group flex min-h-11 items-center justify-center gap-1.5 rounded-full px-1 text-sm whitespace-nowrap text-ink-soft transition-colors hover:text-ink aria-[current]:font-semibold aria-[current]:text-ink md:justify-start md:gap-2 md:px-3 md:text-base"
            >
              <PokeBall className="size-4 opacity-35 grayscale transition-[rotate,opacity,filter] duration-300 group-hover:-rotate-20 group-aria-[current]:rotate-360 group-aria-[current]:opacity-100 group-aria-[current]:grayscale-0" />
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
