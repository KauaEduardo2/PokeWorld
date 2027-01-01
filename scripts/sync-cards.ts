// Baixa as cartas da rotação atual para o banco. Pode ser repetido: só grava o que mudou.
import { syncCatalog } from "@/modules/catalog/server/sync";
import { db } from "@/shared/db";

const started = Date.now();
console.log("Baixando as cartas. Leva de um a três minutos.");
try {
  const { total, created, updated, retired, withoutImage } = await syncCatalog();
  console.log(
    `Pronto em ${Math.round((Date.now() - started) / 1000)} s: ${total} cartas. Novas: ${created}. Alteradas: ${updated}. Fora de uso: ${retired}. Sem imagem: ${withoutImage}.`,
  );
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  console.error("O catálogo anterior foi mantido.");
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
