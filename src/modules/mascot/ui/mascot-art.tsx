import Image from "next/image";
import { useState } from "react";
import { artworkUrl } from "@/integrations/pokeapi/images";
import { PokeBall } from "@/shared/ui/poke-ball";
import { formAt, type Form, type Mascot, type Stage } from "../domain/mascot";

/** `hidden`: forma que ainda não chegou. `light`: silhueta clara, no meio da evolução. */
const looks = { color: "", hidden: "brightness-0 opacity-27", light: "brightness-0 invert" };

type MascotArtProps = {
  form: Form;
  /** Maior lado em que aparece, em pixels, para baixar a imagem no tamanho certo. */
  size: number;
  look?: keyof typeof looks;
  className?: string;
  /** A imagem carregou ou foi trocada pela Poké Bola. */
  onSettled?: () => void;
};

/** Desenho do parceiro, sempre decorativo: o nome vem no texto ao lado. Sem a imagem, fica a Poké Bola. */
export function MascotArt({ form, size, look = "color", className = "size-full", onSettled }: MascotArtProps) {
  const [failed, setFailed] = useState<number | null>(null);
  if (failed === form.pokemonId) return <PokeBall className={`${className} p-[20%] ${looks[look]}`} />;
  return (
    <Image
      src={artworkUrl(form.pokemonId)}
      alt=""
      width={size}
      height={size}
      loading="eager"
      onLoad={onSettled}
      onError={() => {
        setFailed(form.pokemonId);
        onSettled?.();
      }}
      className={`object-contain object-bottom ${className} ${looks[look]}`}
    />
  );
}

/** O parceiro cresce a cada estágio: parte da altura que a forma final ocupa. */
export const growth: Record<Stage, number> = { 1: 0.62, 2: 0.8, 3: 1 };

/** O parceiro no tamanho da forma dele. `size` é o da forma final. */
export function GrownMascot({ mascot, size }: { mascot: Mascot; size: number }) {
  return (
    <span className="block" style={{ width: size * growth[mascot.stage] }}>
      <MascotArt form={formAt(mascot.id, mascot.stage)} size={size} className="aspect-square w-full" />
    </span>
  );
}
