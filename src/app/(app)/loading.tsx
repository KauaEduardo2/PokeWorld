import { pageClass } from "@/shared/ui/page";

export default function Loading() {
  return (
    <div className={pageClass}>
      <p role="status" className="sr-only">
        Carregando
      </p>
      <div aria-hidden="true" className="motion-safe:animate-pulse">
        <div className="h-11 w-48 rounded-2xl bg-line" />
        <div className="mt-8 h-72 rounded-[28px] bg-sky" />
        <div className="mt-8 space-y-4">
          {[0, 1, 2, 3].map((row) => (
            <div key={row} className="h-11 rounded-2xl bg-line/60" />
          ))}
        </div>
      </div>
    </div>
  );
}
