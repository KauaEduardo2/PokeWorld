import { useEffect, useRef, useState } from "react";
import { WHATSAPP_WEB } from "@/integrations/whatsapp";
import { printName, type Card } from "@/modules/catalog/domain/card";
import { shortList } from "@/shared/text";
import { PokeBall } from "@/shared/ui/poke-ball";
import { bestColumns, type WishlistCard } from "../domain/wishlist";
import { copyPng, drawWishlist, savePng } from "./draw-wishlist";

type Drawing = { ok: boolean; missing: Card[] };

type WishlistImageProps = {
  title: string;
  /** O que as cartas são, para quem não vê a imagem. */
  description: string;
  cards: readonly WishlistCard[];
  fileName: string;
  onBack: () => void;
  /** Só quando a lista não coube em uma imagem. */
  onNext?: () => void;
};

/** A imagem pronta, inteira na tela e sem rolagem, para baixar, capturar ou levar ao WhatsApp. */
export function WishlistImage({ title: heading, description, cards, fileName, onBack, onNext }: WishlistImageProps) {
  const [attempt, setAttempt] = useState(0);
  const [drawing, setDrawing] = useState<Drawing | null>(null);
  const [saving, setSaving] = useState<"idle" | "saving" | "failed">("idle");
  const [copying, setCopying] = useState<"idle" | "copying" | "copied" | "failed">("idle");
  const canvas = useRef<HTMLCanvasElement>(null);
  const [columns, setColumns] = useState<number | null>(null);
  const area = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLHeadingElement>(null);

  useEffect(() => title.current?.focus(), []);
  // Só a janela muda a arrumação: seguir a própria área redesenharia sem parar quando um aviso a encolhesse.
  useEffect(() => {
    const arrange = () =>
      area.current &&
      setColumns(bestColumns(cards.length, { width: area.current.clientWidth, height: area.current.clientHeight }));
    arrange();
    window.addEventListener("resize", arrange);
    return () => window.removeEventListener("resize", arrange);
  }, [cards.length]);
  useEffect(() => {
    if (columns === null) return;
    const request = new AbortController();
    drawWishlist(canvas.current!, cards, columns, request.signal)
      .then((missing) => missing && setDrawing({ ok: true, missing }))
      .catch((error: unknown) => {
        console.error(error);
        // Ao rearrumar, uma falha não tira da tela a imagem que já estava pronta.
        if (!request.signal.aborted) setDrawing((shown) => (shown?.ok ? shown : { ok: false, missing: [] }));
      });
    return () => request.abort();
  }, [cards, columns, attempt]);

  const ready = drawing?.ok === true;

  async function download() {
    if (saving === "saving") return;
    setSaving("saving");
    try {
      await savePng(canvas.current!, fileName);
      setSaving("idle");
    } catch (error) {
      console.error(error);
      setSaving("failed");
    }
  }

  async function sendToWhatsApp() {
    if (copying === "copying") return;
    setCopying("copying");
    try {
      await copyPng(canvas.current!);
      setCopying("copied");
      // Só depois da cópia, que o navegador recusa se a página perder o foco. Se ele barrar a aba, resta o link do aviso.
      window.open(WHATSAPP_WEB, "_blank", "noopener");
    } catch (error) {
      console.error(error);
      setCopying("failed");
    }
  }

  return (
    // A altura desconta o menu do celular, que fica no topo, e as margens da página.
    <section className="flex h-[calc(100dvh-var(--chrome))] min-h-72 flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <h1 ref={title} tabIndex={-1} className="mr-auto text-2xl font-semibold tracking-tight outline-none">
          {heading}
        </h1>
        <button type="button" onClick={onBack} className="btn-secondary">
          Voltar à lista
        </button>
        {onNext && (
          <button type="button" onClick={onNext} className="btn-secondary">
            Outra imagem
          </button>
        )}
        <button
          type="button"
          onClick={download}
          disabled={!ready}
          aria-disabled={saving === "saving"}
          className="btn-secondary"
        >
          {saving === "saving" ? "Gerando PNG" : "Baixar PNG"}
        </button>
        <button
          type="button"
          onClick={sendToWhatsApp}
          disabled={!ready}
          aria-disabled={copying === "copying"}
          className="btn-primary"
        >
          {copying === "copying" ? "Copiando imagem" : "Enviar no WhatsApp"}
        </button>
      </div>
      <div className="checkerboard min-h-0 flex-1 rounded-2xl border border-line p-3">
        <div ref={area} className="relative flex size-full items-center justify-center">
          <p
            role="status"
            className={drawing ? "sr-only" : "flex items-center gap-2.5 rounded-full bg-paper px-4 py-2 font-medium"}
          >
            {!drawing && <PokeBall className="size-6 animate-spin" />}
            {!drawing ? "Montando a imagem." : ready ? "Imagem pronta." : ""}
          </p>
          <canvas
            ref={canvas}
            role="img"
            aria-label={`${description}: ${cards.map(({ card, quantity }) => `${quantity} ${card.name}`).join(", ")}`}
            className={`absolute inset-0 size-full object-contain ${ready ? "" : "hidden"}`}
          />
          {drawing && !ready && (
            <div role="alert" className="panel-danger">
              <p>Não consegui montar a imagem. Confira a internet e tente de novo.</p>
              <button
                type="button"
                onClick={() => {
                  setDrawing(null);
                  setAttempt(attempt + 1);
                  title.current?.focus(); // este botão some durante a tentativa
                }}
                className="btn-secondary mt-3 text-ink"
              >
                Tentar de novo
              </button>
            </div>
          )}
        </div>
      </div>
      <div role="status" className={copying === "copied" ? "text-sm" : "sr-only"}>
        {copying === "copied" && (
          <p>
            <strong className="font-semibold">Imagem copiada.</strong> No grupo, cole com Ctrl+V, escreva “Want” na
            legenda e envie. Repita nos outros grupos.{" "}
            <a
              href={WHATSAPP_WEB}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium underline underline-offset-2"
            >
              Abrir o WhatsApp
            </a>
          </p>
        )}
      </div>
      {copying === "failed" && (
        <p role="alert" className="panel-danger">
          Não consegui copiar a imagem. Permita o acesso à área de transferência ou use “Baixar PNG”.
        </p>
      )}
      {saving === "failed" && (
        <p role="alert" className="panel-danger">
          Não consegui gerar o PNG. Tente de novo ou tire um print da tela.
        </p>
      )}
      {drawing && drawing.missing.length > 0 && (
        <p className="panel-warning">
          Sem imagem disponível, {drawing.missing.length === 1 ? "sai" : "saem"} só com o nome:{" "}
          {shortList(drawing.missing.map(printName))}.
        </p>
      )}
    </section>
  );
}
