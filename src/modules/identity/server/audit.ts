import "server-only";
import { db, type DbClient } from "@/shared/db";
import type { BusinessContext } from "./context";

type AuditEntry = {
  entity: string;
  entityId: string;
  action: string;
  before?: unknown;
  after?: unknown;
};

const toJson = (value: unknown) => (value === undefined ? null : JSON.stringify(value));

/** Registra uma alteração. Receba o cliente da transação para valer junto com ela. */
export async function recordAudit(
  client: DbClient,
  context: Pick<BusinessContext, "businessId" | "userId">,
  entry: AuditEntry,
) {
  await client.auditLog.create({
    data: {
      businessId: context.businessId,
      userId: context.userId,
      entity: entry.entity,
      entityId: entry.entityId,
      action: entry.action,
      before: toJson(entry.before),
      after: toJson(entry.after),
    },
  });
}

/** Registros do negócio, do mais novo para o mais antigo. */
export async function listAudit(
  context: BusinessContext,
  { limit = 20, before }: { limit?: number; before?: string } = {},
) {
  const take = Math.min(Math.max(limit, 1), 100);
  const rows = await db.auditLog.findMany({
    where: { businessId: context.businessId, ...(before && { id: { lt: BigInt(before) } }) },
    orderBy: { id: "desc" },
    take: take + 1,
    select: { id: true, entity: true, entityId: true, action: true, createdAt: true },
  });
  const items = rows.slice(0, take).map((row) => ({ ...row, id: String(row.id) }));
  return { items, nextCursor: rows.length > take ? (items.at(-1)?.id ?? null) : null };
}
