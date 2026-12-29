import Link from "next/link";

export function PageHeader({ title, description, children }: { title: string; description?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-4xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="mt-2 max-w-prose text-ink-soft">{description}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}

export const pageClass = "px-3 py-6 md:px-8";

export function BackLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="text-link mb-3 inline-flex min-h-11 items-center text-ink-soft">
      {children}
    </Link>
  );
}

export function EmptyState({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-[28px] bg-sky/50 px-6 py-16 text-center">
      <h2 className="text-xl font-semibold">{title}</h2>
      {children}
    </div>
  );
}

export function Figures({ items }: { items: readonly (readonly [label: string, value: string, detail?: string])[] }) {
  return (
    <dl className="grid grid-cols-2 gap-x-5 gap-y-6 md:flex md:flex-wrap md:gap-x-12">
      {items.map(([label, value, detail]) => (
        <div key={label}>
          <dt className="text-sm text-ink-soft">{label}</dt>
          <dd className="text-[21px] font-semibold tracking-tight tabular-nums">{value}</dd>
          {detail && <dd className="text-sm text-ink-soft">{detail}</dd>}
        </div>
      ))}
    </dl>
  );
}
