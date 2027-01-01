import { statusLabels, type SaleStatus } from "../domain/sale";

const styles: Record<SaleStatus, string> = {
  quote: "bg-neutral-soft text-neutral-ink",
  assembling: "bg-warning-soft text-warning-ink",
  done: "bg-info-soft text-info-ink",
  delivered: "bg-success-soft text-success-ink",
  cancelled: "bg-danger-soft text-danger-ink line-through",
};

export function StatusBadge({ status }: { status: SaleStatus }) {
  return (
    <span
      className={`inline-block rounded-full px-2.5 py-0.5 text-sm font-semibold whitespace-nowrap ${styles[status]}`}
    >
      {statusLabels[status]}
    </span>
  );
}
