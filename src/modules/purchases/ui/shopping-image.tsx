import { useMemo, useState } from "react";
import { MAX_WISHLIST_CARDS, type WishlistCard } from "@/modules/wishlist/domain/wishlist";
import { WishlistImage } from "@/modules/wishlist/ui/wishlist-image";
import { useWorkspace } from "@/modules/workspace/store";

/** A lista em imagem, como na Wishlist. Acima do limite dela, sai mais de uma. */
export function ShoppingImage({ cards }: { cards: readonly WishlistCard[] }) {
  const { today } = useWorkspace();
  const [part, setPart] = useState(0);
  const parts = Math.ceil(cards.length / MAX_WISHLIST_CARDS);
  // Uma lista nova a cada vez refaria o desenho.
  const shown = useMemo(() => cards.slice(part * MAX_WISHLIST_CARDS, (part + 1) * MAX_WISHLIST_CARDS), [cards, part]);
  return (
    <WishlistImage
      key={part}
      title={`Imagem da lista de compras${parts === 1 ? "" : ` ${part + 1} de ${parts}`}`}
      description="Cartas para comprar"
      cards={shown}
      fileName={`compras-${today}${parts === 1 ? "" : `-${part + 1}`}.png`}
      onBack={() => window.history.back()}
      onNext={parts === 1 ? undefined : () => setPart((part + 1) % parts)}
    />
  );
}
