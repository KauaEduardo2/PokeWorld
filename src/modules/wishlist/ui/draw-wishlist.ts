import { fetchCardImage } from "@/integrations/card-images";
import type { Card } from "@/modules/catalog/domain/card";
import { CARD_HEIGHT, CARD_WIDTH, wishlistLayout, type WishlistCard } from "../domain/wishlist";

/** A do sistema: o Next dá um nome próprio à família. */
const fontFamily = () => getComputedStyle(document.body).fontFamily;
/** Proporção do canto arredondado de uma carta impressa. */
const RADIUS = CARD_WIDTH * 0.046;

/**
 * Desenha as cartas lado a lado. O que não é carta fica transparente. Devolve as que saíram sem imagem, só com o nome,
 * ou `null` se o pedido foi cancelado; o desenho anterior só é trocado quando o novo está pronto.
 */
export async function drawWishlist(
  canvas: HTMLCanvasElement,
  cards: readonly WishlistCard[],
  columns: number,
  signal: AbortSignal,
): Promise<Card[] | null> {
  const images = await Promise.all(cards.map(({ card }) => (card.image ? fetchCardImage(card.image) : null)));
  if (signal.aborted) return null;
  const { width, height, places, scale } = wishlistLayout(cards.length, columns);
  canvas.width = Math.floor(width * scale);
  canvas.height = Math.floor(height * scale);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("O navegador não permitiu desenhar a imagem.");
  context.scale(scale, scale);

  cards.forEach(({ card, quantity }, position) => {
    const { x, y } = places[position]!;
    const image = images[position];
    context.save();
    context.beginPath();
    context.roundRect(x, y, CARD_WIDTH, CARD_HEIGHT, RADIUS);
    context.clip();
    if (image) context.drawImage(image, x, y, CARD_WIDTH, CARD_HEIGHT);
    else drawMissing(context, x, y, card.name, `${card.setCode} ${card.number}`);
    context.restore();
    image?.close();
    if (quantity > 1) drawQuantity(context, x, y, quantity);
  });

  return cards.filter((_, position) => !images[position]).map(({ card }) => card);
}

/** Converter para PNG leva segundos em imagens grandes: só é feito para quem vai baixar ou copiar. */
async function toPng(canvas: HTMLCanvasElement) {
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("O navegador não gerou o PNG.");
  return blob;
}

/** Copia com fundo branco: em conversas, a transparência pode virar preto. */
export async function copyPng(canvas: HTMLCanvasElement) {
  const opaque = document.createElement("canvas");
  opaque.width = canvas.width;
  opaque.height = canvas.height;
  const context = opaque.getContext("2d");
  if (!context) throw new Error("O navegador não permitiu desenhar a imagem.");
  context.fillStyle = "#fff";
  context.fillRect(0, 0, opaque.width, opaque.height);
  context.drawImage(canvas, 0, 0);
  // Recebe a promessa, e não o PNG pronto: o Safari só aceita a cópia pedida ainda dentro do clique.
  await navigator.clipboard.write([new ClipboardItem({ "image/png": toPng(opaque) })]);
}

export async function savePng(canvas: HTMLCanvasElement, fileName: string) {
  const url = URL.createObjectURL(await toPng(canvas));
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000); // o navegador ainda lê o endereço depois do clique
}

function drawMissing(context: CanvasRenderingContext2D, x: number, y: number, name: string, print: string) {
  context.fillStyle = "#5b616e";
  context.fillRect(x, y, CARD_WIDTH, CARD_HEIGHT);
  context.fillStyle = "#fff";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.font = `600 56px ${fontFamily()}`;
  context.fillText(name, x + CARD_WIDTH / 2, y + CARD_HEIGHT / 2 - 40, CARD_WIDTH * 0.86);
  context.font = `400 40px ${fontFamily()}`;
  context.fillText(print, x + CARD_WIDTH / 2, y + CARD_HEIGHT / 2 + 40, CARD_WIDTH * 0.86);
}

/** Número de cópias, na parte de baixo da carta. */
function drawQuantity(context: CanvasRenderingContext2D, x: number, y: number, quantity: number) {
  const center = { x: x + CARD_WIDTH / 2, y: y + CARD_HEIGHT - 84 };
  context.beginPath();
  context.arc(center.x, center.y, 62, 0, Math.PI * 2);
  context.fillStyle = "#16181d";
  context.fill();
  context.lineWidth = 7;
  context.strokeStyle = "#fff";
  context.stroke();
  context.fillStyle = "#fff";
  context.textAlign = "center";
  context.textBaseline = "alphabetic";
  context.font = `700 78px ${fontFamily()}`;
  const text = String(quantity);
  const { actualBoundingBoxAscent: ascent, actualBoundingBoxDescent: descent } = context.measureText(text);
  context.fillText(text, center.x, center.y + (ascent - descent) / 2);
}
