import { request } from "./http";

const TCGDEX = "https://assets.tcgdex.net/";
const LIMITLESS = "https://limitlesstcg.nyc3.cdn.digitaloceanspaces.com/tpci/";

/** Só endereços liberados em next.config.ts; outro qualquer quebraria a tela que mostrasse a carta. */
export const isKnownCardImage = (url: string) => /^https:\/\/assets\.tcgdex\.net\/(pt|en)\//.test(url) || url.startsWith(LIMITLESS);

/** Endereço da imagem no tamanho pedido. A TCGdex guarda um endereço base; a Limitless, um arquivo único. */
export const cardImageUrl = (image: string, quality: "low" | "high" = "low") => (image.startsWith(TCGDEX) ? `${image}/${quality}.webp` : image);

/** Fonte reserva, usada quando a TCGdex não tem a imagem: todas as energias básicas e parte das promocionais. */
export const limitlessImage = (setCode: string, number: string, language: "PT" | "EN") =>
  `${LIMITLESS}${setCode}/${setCode}_${number.padStart(3, "0")}_R_${language}_LG.png`;

/**
 * Baixa a imagem no navegador, para desenhar em um arquivo. As duas fontes liberam essa leitura (CORS).
 * A sincronização só confere a pequena: sem a grande, serve ela. `null` se a fonte não tem nenhuma; falha passageira é erro.
 */
export async function fetchCardImage(image: string): Promise<ImageBitmap | null> {
  for (const url of new Set([cardImageUrl(image, "high"), cardImageUrl(image, "low")])) {
    const response = await request(url);
    if (response.ok) return createImageBitmap(await response.blob());
  }
  return null;
}
