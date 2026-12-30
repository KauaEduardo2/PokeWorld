"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { PokeBall } from "./poke-ball";

const items = [
  { href: "/", label: "Painel" },
  { href: "/vendas", label: "Vendas" },
  { href: "/cartas", label: "Cartas" },
  { href: "/wishlist", label: "Wishlist" },
];

export function MainNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Principal" className="order-last w-full md:order-none">
      <ul className="flex justify-between md:flex-col">
        {items.map(({ href, label }) => (
          <li key={href}>
            <Link
              href={href}
              aria-current={pathname === href ? "page" : href !== "/" && pathname.startsWith(`${href}/`) ? "true" : undefined}
              className="group flex min-h-11 items-center gap-1.5 rounded-full px-1 text-ink-soft transition-colors hover:text-ink aria-[current]:font-semibold aria-[current]:text-ink md:gap-2 md:px-3"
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
