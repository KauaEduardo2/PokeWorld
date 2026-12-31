import { isInRotation, type Card } from "../domain/card";

/** Nome, sigla e número embaixo da carta, com o aviso de rotação. */
export function CardCaption({ card, marks }: { card: Card; marks: readonly string[] }) {
  return (
    <>
      <h2 className="mt-3 leading-tight font-semibold">{card.name}</h2>
      <p className="text-sm text-ink-soft">
        {card.setCode} {card.number}
        {!isInRotation(card, marks) && <span className="block text-danger">Fora da rotação</span>}
      </p>
    </>
  );
}
