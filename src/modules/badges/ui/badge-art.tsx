import { useId } from "react";
import { GOLD } from "@/shared/ui/tone";
import type { BadgeId } from "../domain/badge";

const GOLD_DARK = "#a97a1e";
export const HOLE = "#0c3b3d";
const GHOST = "#d5d9e0";

/** `outline` faz a borda, a silhueta e o verso: só formas soltas, sem `<g>`, porque também serve de recorte. `enamel` é o desenho. */
type Art = { outline: React.ReactNode; enamel: React.ReactNode };

const peak = "M50 13L89 84H11Z";
const hexagon = "M50 9L86 30V70L50 91 14 70V30Z";
const bag = "M21 37H79L86 88H14Z";
const bagHandle = "M31 40V31a19 19 0 0 1 38 0V40H60V31a10 10 0 0 0-20 0V40Z";
const watchButtons = "M42 9H58V26H42ZM75 20L86 31 78 38 68 28Z";
const blade = "M50 50V11C69 11 81 22 81 37Z";
const sprout = "M46 64V36H54V64Z";
const leftLeaf = "M50 47C29 49 15 37 15 18 36 16 50 28 50 47Z";
const rightLeaf = "M50 41C50 22 64 9 86 11 86 32 71 43 50 41Z";
const cup = "M27 11H73V38C73 56 62 65 50 65S27 56 27 38Z";
const cupHandles =
  "M29 19H11V28C11 43 20 51 32 51V42C24 41 20 36 20 28H29ZM71 19H89V28C89 43 80 51 68 51V42C76 41 80 36 80 28H71Z";
const cupStem = "M44 60H56V78H44Z";

const fan = [
  { turn: -34, color: "#3d7fd1", y: 21, height: 48 },
  { turn: 34, color: "#3fa06c", y: 21, height: 48 },
  { turn: 0, color: "#f4b63a", y: 11, height: 62 },
];
const blades = [
  ["#e4484f", "#b32d34"],
  ["#f4b63a", "#c98a12"],
  ["#3d7fd1", "#285da3"],
  ["#3fa06c", "#28754b"],
].map(([light, dark], index) => ({ light, dark, turn: `rotate(${index * 90} 50 50)` }));
const coins = [
  { x: 15, y: 75, color: "#c9741a" },
  { x: 19, y: 62, color: "#f09a2b" },
];

/** Estrela de cinco pontas com a ponta de cima em (x, y - 10 vezes a escala). */
const Star = ({ x, y, size, fill }: { x: number; y: number; size: number; fill: string }) => (
  <path
    fill={fill}
    transform={`translate(${x} ${y}) scale(${size / 10})`}
    d="M0-10L2.6-3.6 9.5-3.1 4.3 1.4 5.9 8.1 0 4.5-5.9 8.1-4.3 1.4-9.5-3.1-2.6-3.6Z"
  />
);

/** Desenhos próprios, no estilo de broche esmaltado. */
const arts: Record<BadgeId, Art> = {
  journey: {
    outline: <path d={peak} />,
    enamel: (
      <>
        <path fill="#4b8fd6" d={peak} />
        <path fill="#2f6cb0" d="M50 13L89 84H54L60 60 47 42Z" />
        <path fill="#fff" d="M50 13L64 38 56 34 50 42 43 34 36 38Z" />
        <path fill="#ffe7a6" d="M30 84C36 74 62 74 58 65S42 58 50 47C49 57 72 58 69 67S50 76 52 84Z" />
      </>
    ),
  },
  workshop: {
    outline: <path d={hexagon} />,
    enamel: (
      <>
        <path fill="#ee8a3c" d={hexagon} />
        <path fill="#c96520" d="M86 30V70L50 91V50Z" />
        <path fill="#ffb273" d="M50 9L86 30 50 50 14 30Z" />
        <rect x="33" y="25" width="34" height="50" rx="5" fill="#fff" />
        <path
          fill="none"
          stroke="#c96520"
          strokeWidth="7"
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M41 51L48 58 60 42"
        />
      </>
    ),
  },
  collection: {
    outline: (
      <>
        {fan.map(({ turn, y, height }) => (
          <rect key={turn} x="35" y={y} width="30" height={height} rx="5" transform={`rotate(${turn} 50 84)`} />
        ))}
        <rect x="24" y="70" width="52" height="18" rx="6" />
      </>
    ),
    enamel: (
      <>
        {fan.map(({ turn, y, height, color }) => (
          <rect
            key={turn}
            x="35"
            y={y}
            width="30"
            height={height}
            rx="5"
            transform={`rotate(${turn} 50 84)`}
            fill={color}
            stroke="#7c2230"
            strokeWidth="2.5"
          />
        ))}
        <rect x="40" y="17" width="20" height="22" rx="3" fill="#fff6dc" />
        <Star x={50} y={28.5} size={8} fill="#d9373f" />
        <path stroke="#a86a0c" strokeWidth="3.5" strokeLinecap="round" d="M42 47H58M42 55H53" />
        <rect x="24" y="70" width="52" height="18" rx="6" fill="#d9373f" />
        <path fill="#a3262c" d="M24 79H76V82a6 6 0 0 1-6 6H30a6 6 0 0 1-6-6Z" />
      </>
    ),
  },
  buyer: {
    outline: (
      <>
        <path d={bag} />
        <path d={bagHandle} />
      </>
    ),
    enamel: (
      <>
        <path fill="#9c2f63" d={bagHandle} />
        <path fill="#e0629a" d={bag} />
        <path fill="#c04580" d="M58 37H79L86 88H63Z" />
        <g transform="rotate(-9 50 63)">
          <rect x="38" y="47" width="24" height="33" rx="4" fill="#fff" />
          <path
            fill="none"
            stroke="#e0629a"
            strokeWidth="6"
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M50 54V71M43 64L50 71 57 64"
          />
        </g>
      </>
    ),
  },
  punctual: {
    outline: (
      <>
        <circle cx="50" cy="57" r="32" />
        <path d={watchButtons} />
      </>
    ),
    enamel: (
      <>
        <path fill="#50389a" d={watchButtons} />
        <circle cx="50" cy="57" r="32" fill="#7d62cf" />
        <circle cx="50" cy="57" r="22" fill="#fff" />
        <path fill="#cfc3f2" d="M50 57V35A22 22 0 0 1 72 57Z" />
        <path
          fill="none"
          stroke="#3a2778"
          strokeWidth="6"
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M50 42V57H61"
        />
      </>
    ),
  },
  variety: {
    outline: (
      <>
        {blades.map(({ turn }) => (
          <path key={turn} d={blade} transform={turn} />
        ))}
      </>
    ),
    enamel: (
      <>
        {blades.map(({ turn, light, dark }) => (
          <g key={turn} transform={turn}>
            <path fill={light} d={blade} />
            <path fill={dark} d="M50 50V11C56 24 64 32 81 37Z" />
          </g>
        ))}
        <circle cx="50" cy="50" r="8" fill="#fff" />
      </>
    ),
  },
  profit: {
    outline: (
      <>
        {coins.map(({ x, y }) => (
          <rect key={y} x={x} y={y} width="62" height="14" rx="6" />
        ))}
        <path d={sprout} />
        <path d={leftLeaf} />
        <path d={rightLeaf} />
      </>
    ),
    enamel: (
      <>
        <path fill="#28754b" d={sprout} />
        <path fill="#4fb57e" d={leftLeaf} />
        <path fill="#6fd09a" d={rightLeaf} />
        <path fill="none" stroke="#28754b" strokeWidth="3" strokeLinecap="round" d="M25 26L47 45M77 19L53 39" />
        {coins.map(({ x, y, color }) => (
          <g key={y}>
            <rect x={x} y={y} width="62" height="14" rx="6" fill={color} />
            <path
              stroke="#7d440a"
              strokeWidth="3"
              strokeLinecap="round"
              d={`M${x + 12} ${y + 4}v6m11-6v6m11-6v6m11-6v6`}
            />
          </g>
        ))}
      </>
    ),
  },
  champion: {
    outline: (
      <>
        <path d={cup} />
        <path d={cupHandles} />
        <path d={cupStem} />
        <rect x="27" y="76" width="46" height="13" rx="4" />
      </>
    ),
    enamel: (
      <>
        <path fill="#a3262c" d={cupHandles} />
        <path fill="#a3262c" d={cupStem} />
        <path fill="#e4484f" d={cup} />
        <path fill="#bd2c34" d="M60 11H73V38C73 56 62 65 50 65 58 58 60 50 60 38Z" />
        <rect x="27" y="76" width="46" height="13" rx="4" fill="#33363f" />
        <Star x={48} y={36} size={15} fill="#fff3c9" />
      </>
    ),
  },
};

/** A silhueta com folga em volta. */
const Rim = ({
  color,
  width = 9,
  drop = 0,
  children,
}: {
  color: string;
  width?: number;
  drop?: number;
  children: React.ReactNode;
}) => (
  <g fill={color} stroke={color} strokeWidth={width} strokeLinejoin="round" transform={`translate(0 ${drop})`}>
    {children}
  </g>
);

type BadgeArtProps = {
  id: BadgeId;
  /** `hole`: encaixe vazio no estojo. `ghost`: o que falta, sobre fundo claro. `back`: verso, para a insígnia que gira. */
  look?: "pin" | "hole" | "ghost" | "back";
  /** Classe do reflexo que atravessa a insígnia; sem ela, não há reflexo. */
  glint?: string;
  className?: string;
};

/** O desenho de uma insígnia. Só decoração: o nome e a situação vão sempre em texto. */
export function BadgeArt({ id, look = "pin", glint, className }: BadgeArtProps) {
  const clipId = useId();
  const { outline, enamel } = arts[id];
  return (
    <svg className={className} viewBox="0 0 100 100" aria-hidden="true">
      {look === "hole" && (
        <Rim color="#ffffff33" drop={1.8}>
          {outline}
        </Rim>
      )}
      {look === "hole" && <Rim color={HOLE}>{outline}</Rim>}
      {look === "ghost" && <Rim color={GHOST}>{outline}</Rim>}
      {look === "back" && (
        <g transform="matrix(-1 0 0 1 100 0)">
          <Rim color={GOLD_DARK}>{outline}</Rim>
          <Rim color={GOLD} width={5}>
            {outline}
          </Rim>
        </g>
      )}
      {look === "pin" && (
        <>
          <Rim color={GOLD_DARK} drop={2}>
            {outline}
          </Rim>
          <Rim color={GOLD}>{outline}</Rim>
          {enamel}
          {glint && (
            <>
              <clipPath id={clipId}>{outline}</clipPath>
              <g clipPath={`url(#${clipId})`}>
                <path
                  data-glint
                  className={glint}
                  fill="#fff"
                  fillOpacity="0.6"
                  d="M-52 100L-12 0H4L-36 100ZM-28 100L12 0H17L-23 100Z"
                />
              </g>
            </>
          )}
        </>
      )}
    </svg>
  );
}
