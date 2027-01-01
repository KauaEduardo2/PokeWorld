import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { saveCatalog } from "@/modules/catalog/server/sync";
import { badges } from "@/modules/badges/domain/badge";
import { auth } from "@/modules/identity/server/auth";
import { createFirstAdministrator } from "@/modules/identity/server/first-administrator";
import { businessDay, dayToDate } from "@/shared/date";
import { db } from "@/shared/db";
import { testCatalog } from "../support/catalog";
import { resetTestDatabase } from "../support/database";
import { buildExampleSales, exampleCards } from "../support/example/data";
import { sessionFile, shops, testAdmin } from "./fixtures";

await resetTestDatabase();
await createFirstAdministrator(testAdmin);
// Saiu da rotação, mas está em vendas antigas: elas precisam continuar abrindo.
const retired = "sv04-139";
const catalog = testCatalog([retired]);
await saveCatalog(catalog);
await db.card.update({ where: { id: retired }, data: { active: false } });

const admin = await db.user.findFirstOrThrow({ include: { members: true } });
await seedBusiness(admin.members[0]!.organizationId);
await seedAwards(admin.members[0]!.organizationId);
mkdirSync("test-results/sessions", { recursive: true });
for (const shop of shops) {
  const business = await db.organization.create({
    data: {
      id: `shop-${shop}`,
      name: testAdmin.businessName,
      slug: shop,
      members: { create: { id: `member-${shop}`, userId: admin.id, role: "owner" } },
    },
  });
  if (shop !== "vazia") await seedBusiness(business.id);
  if (shop !== "vazia" && shop !== "estoque") await seedStock(business.id);
  // Outra versão da Dragapult ex, para trocar na montagem.
  if (shop === "montagem")
    await db.cardStock.create({ data: { businessId: business.id, cardId: "sv06-200", quantity: 2 } });
  if (shop === "cartas-livres" || shop === "janela-da-carta") await seedPicks(business.id);
  if (shop.startsWith("insignias")) await pickWholeDeck(business.id);
  else if (shop !== "vazia") await seedAwards(business.id);
  if (shop === "antigas") await ageFirstSales(business.id);
  // Nas demais, o canto do menu mostra o convite.
  if (shop === "leitura")
    await db.mascot.create({ data: { businessId: business.id, pokemon: "dreepy", stage: 3, celebratedStage: 3 } });
  if (shop === "parceiro") await keepDelivered(business.id, 7);
  if (shop === "parceiro-evolui") {
    await keepDelivered(business.id, 9);
    await db.mascot.create({ data: { businessId: business.id, pokemon: "gible", stage: 1, celebratedStage: 1 } });
  }
  // Evolução já alcançada, à espera de uma tela.
  if (shop === "parceiro-imagem") {
    await keepDelivered(business.id, 10);
    await db.mascot.create({ data: { businessId: business.id, pokemon: "gible", stage: 2, celebratedStage: 1 } });
  }
  if (shop === "parceiro-insignia") {
    await keepDelivered(business.id, 30);
    await db.mascot.create({ data: { businessId: business.id, pokemon: "riolu", stage: 1, celebratedStage: 1 } });
    await db.badgeAward.update({
      where: { businessId_badge: { businessId: business.id, badge: "journey" } },
      data: { celebratedAt: null },
    });
  }
  writeFileSync(sessionFile(shop), JSON.stringify(await signInAt(business.id)));
}
const stranger = await db.organization.create({
  data: { id: "shop-sem-negocio", name: testAdmin.businessName, slug: "sem-negocio" },
});
writeFileSync(sessionFile("sem-negocio"), JSON.stringify(await signInAt(stranger.id)));
await db.$disconnect();

/** Sessão já aberta no negócio, no formato do Playwright. Chamada direta: não conta no limite de tentativas. */
async function signInAt(businessId: string) {
  const response = await auth.api.signInEmail({
    body: { email: testAdmin.email, password: testAdmin.password },
    asResponse: true,
  });
  const { token } = (await response.json()) as { token: string };
  await db.session.update({ where: { token }, data: { activeOrganizationId: businessId } });
  const cookies = response.headers.getSetCookie().map((header) => {
    const [pair = ""] = header.split(";");
    const separator = pair.indexOf("=");
    return {
      name: pair.slice(0, separator),
      value: pair.slice(separator + 1),
      domain: "localhost",
      path: "/",
      expires: -1,
      httpOnly: true,
      secure: false,
      sameSite: "Lax",
    };
  });
  return { cookies, origins: [] };
}

/** Seis meses de vendas e os custos, gravados direto: refazer cada venda pelas telas levaria minutos. */
async function seedBusiness(businessId: string) {
  const ids = new Set(catalog.cards.map((card) => card.id));
  const sales = buildExampleSales(businessDay());
  await db.cardCost.createMany({
    data: exampleCards.flatMap(({ id, costCents, standardCost }) =>
      ids.has(id) && !standardCost ? [{ businessId, cardId: id, unitCostCents: costCents }] : [],
    ),
  });
  await db.sale.createMany({
    data: sales.map((sale) => ({
      businessId,
      number: sale.id,
      creationKey: randomUUID(),
      customerName: sale.customer,
      deckName: sale.deckName,
      coverCardId: sale.coverCardId,
      status: sale.status,
      quotedOn: dayToDate(sale.quotedOn),
      dueOn: sale.dueOn && dayToDate(sale.dueOn),
      deliveredOn: sale.deliveredOn && dayToDate(sale.deliveredOn),
      priceCents: sale.priceCents,
      notes: sale.notes || null,
      listText: sale.list.text,
    })),
  });
  await db.saleCard.createMany({
    data: sales.flatMap((sale) => {
      const lines = sale.list.text.split("\n");
      return sale.list.cards.map(({ cardId, quantity }, index) => {
        const sold = sale.soldCards?.[index];
        return {
          businessId,
          saleNumber: sale.id,
          position: index + 1,
          originalLine: lines[index]!,
          quantity,
          cardId,
          cardName: sold?.name,
          setCode: sold?.setCode,
          cardNumber: sold?.number,
          unitCostCents: sold?.unitCostCents,
        };
      });
    }),
  });
}

/** Na venda 84, em montagem: sobra Riolu, falta Makuhita e há mais Solrock separada do que o estoque conta. Da 85, concluída, Dreepy na conta certa. */
async function seedPicks(businessId: string) {
  const owned = { "me01-076": 6, "me01-072": 2, "me01-075": 2, "sv06-128": 4 };
  for (const [cardId, quantity] of Object.entries(owned)) {
    await db.cardStock.upsert({
      where: { businessId_cardId: { businessId, cardId } },
      create: { businessId, cardId, quantity },
      update: { quantity },
    });
  }
  const picked = { "me01-076": 1, "me01-072": 1, "me01-075": 3 };
  await db.salePick.createMany({
    data: Object.entries(picked).map(([cardId, quantity]) => ({ businessId, saleNumber: 84, cardId, quantity })),
  });
}

/** As vendas de exemplo já dariam insígnias: comemoradas aqui, a janela não aparece no meio dos outros testes. */
async function seedAwards(businessId: string) {
  const earnedAt = new Date("2026-06-15T15:00:00Z");
  const missing = ["collection", "buyer"];
  await db.badgeAward.createMany({
    data: badges
      .filter(({ id }) => !missing.includes(id))
      .map(({ id }) => ({ businessId, badge: id, earnedAt, celebratedAt: earnedAt })),
  });
}

/** Deixa só as primeiras entregas; as outras ficam canceladas. */
async function keepDelivered(businessId: string, count: number) {
  const sales = await db.sale.findMany({
    where: { businessId, status: "delivered" },
    orderBy: { number: "asc" },
    select: { number: true },
  });
  if (sales.length < count) throw new Error(`O exemplo só tem ${sales.length} entregas.`);
  await db.sale.updateMany({
    where: { businessId, number: { in: sales.slice(count).map(({ number }) => number) } },
    data: { status: "cancelled" },
  });
}

/** Leva para dois anos atrás as vendas 1 (entregue) e 2 (cancelada): ficam fora do que toda página carrega. */
async function ageFirstSales(businessId: string) {
  const old = dayToDate(`${Number(businessDay().slice(0, 4)) - 2}-03-10`);
  await db.sale.updateMany({
    where: { businessId, number: { in: [1, 2] } },
    data: { quotedOn: old, deliveredOn: old },
  });
  await db.sale.update({ where: { businessId_number: { businessId, number: 2 } }, data: { status: "cancelled" } });
}

/** A venda 84, em montagem, com tudo separado: falta só concluir. */
async function pickWholeDeck(businessId: string) {
  const lines = await db.saleCard.findMany({
    where: { businessId, saleNumber: 84 },
    select: { cardId: true, quantity: true },
  });
  await db.salePick.createMany({
    data: lines.map(({ cardId, quantity }) => ({ businessId, saleNumber: 84, cardId: cardId!, quantity })),
  });
}

/** De nenhuma a sete cópias: cobre pilha, falta e reserva para as encomendas. */
async function seedStock(businessId: string) {
  const cards = exampleCards.flatMap(({ id }, index) =>
    index % 8 > 0 && id !== retired ? [{ businessId, cardId: id, quantity: index % 8 }] : [],
  );
  await db.cardStock.createMany({ data: cards });
  await db.stockMovement.createMany({
    data: cards.map(({ quantity, ...card }) => ({
      ...card,
      delta: quantity,
      balanceAfter: quantity,
      reason: "manual",
      operationKey: randomUUID(),
    })),
  });
}
