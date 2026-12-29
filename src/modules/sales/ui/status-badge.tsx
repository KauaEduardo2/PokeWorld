import { statusLabels, type SaleStatus } from "../domain/sale";

const styles: Record<SaleStatus, string> = {
  quote: "bg-[#eceef2] text-[#3f4654]",
  confirmed: "bg-[#dfe9f8] text-[#234f91]",
  assembling: "bg-[#fff3dc] text-[#5c3d00]",
  delivered: "bg-[#dff1e4] text-[#1c5a32]",
  cancelled: "bg-[#eceef2] text-[#3f4654] line-through",
  returned: "bg-[#fbe3e1] text-[#8c2119]",
};

export function StatusBadge({ status }: { status: SaleStatus }) {
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-sm font-semibold whitespace-nowrap ${styles[status]}`}>{statusLabels[status]}</span>;
}
