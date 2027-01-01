import { ligaPokemonLink } from "@/integrations/liga-pokemon";
import { printName, type Card } from "../domain/card";

/** O preço da carta na Liga Pokémon, em outra aba. Sem página conhecida, abre a busca. */
export function LigaLink({ card, className }: { card: Card; className: string }) {
  const { url, exact } = ligaPokemonLink(card);
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className={className}>
      {exact ? "Ver preço na Liga Pokémon" : "Buscar na Liga Pokémon"}
      <span className="sr-only">: {printName(card)} (abre em outra aba)</span>
    </a>
  );
}
