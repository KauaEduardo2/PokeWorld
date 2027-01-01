const INK = "#16181d";
const RED = "#d9373f";
const TEAL = "#2a9d8f";

/** Cada letra tem lugar e giro próprios; os dois "o" são desenhados como bolas. */
const letters = [
  { char: "P", x: 14, y: 92, turn: -6, color: RED },
  { char: "k", x: 134, y: 94, turn: 4, color: RED },
  { char: "e", x: 188, y: 92, turn: -3, color: RED },
  { char: "W", x: 10, y: 190, turn: -4, color: TEAL },
  { char: "r", x: 178, y: 186, turn: -3, color: TEAL },
  { char: "l", x: 217, y: 182, turn: 3, color: TEAL },
  { char: "d", x: 241, y: 188, turn: 5, color: TEAL },
];

const place = ({ x, y, turn }: (typeof letters)[number], drop = 0) =>
  `translate(${x} ${y + drop}) rotate(${turn} 28 -30)`;

/** Marca do sistema. As letras usam a fonte da página. */
export function Logo({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="-6 -8 322 220" role="img" aria-label="PokéWorld">
      <g fontSize="104" fontWeight="900">
        {/* Contorno de todas antes das cores, para uma letra não cobrir a vizinha; o de baixo faz a espessura. */}
        <g fill={INK} stroke={INK} strokeWidth="17" strokeLinejoin="round">
          {[6, 0].map((drop) =>
            letters.map((letter) => (
              <text key={`${letter.char}-${drop}`} transform={place(letter, drop)}>
                {letter.char}
              </text>
            )),
          )}
        </g>
        <circle cx="106" cy="70" r="37" fill={INK} />
        <circle cx="145" cy="163" r="40" fill={INK} />
        {letters.map((letter) => (
          <text key={letter.char} transform={place(letter)} fill={letter.color}>
            {letter.char}
          </text>
        ))}
      </g>

      {/* Poké Bola */}
      <g transform="translate(106 64) scale(.775)">
        <circle r="40" fill="#fff" />
        <path d="M-40 0a40 40 0 0 1 80 0z" fill={RED} />
        <path
          d="M-27-14c3-7 8-12 15-15"
          fill="none"
          stroke="#fff"
          strokeOpacity=".75"
          strokeWidth="6"
          strokeLinecap="round"
        />
        <BallLines />
      </g>

      {/* Bola que também é um mundo: continentes em cima, morros embaixo */}
      <g transform="translate(145 157) scale(.875)">
        <circle r="40" fill="#dff0fa" />
        <path d="M-40 0a40 40 0 0 1 80 0z" fill={RED} />
        <path
          d="M-34-22c6-10 16-16 24-13 5 2 1 7-3 9s-2 8-8 9-6 7-11 6-5-6-2-11zM12-34c9 0 20 8 24 17 2 5-4 6-8 3s-9 0-12-5 1-6-3-9-5-6-1-6z"
          fill="#f0797c"
        />
        <path d="M-36 17.4C-26 7-17 9-8 18S16 10 24 8s11 2 14 4.5A40 40 0 0 1-36 17.4z" fill="#8fd0a5" />
        <path d="M-27 29.5C-17 24-8 25 0 29s20 3 32-5a40 40 0 0 1-59 5.5z" fill="#3fa06c" />
        <BallLines />
      </g>

      {/* Raio no lugar do acento e folha */}
      <path
        transform="translate(226 24) rotate(14) scale(1.5)"
        d="M4-16-9 3h7l-4 14L10-4H2z"
        fill="#ffc83d"
        stroke={INK}
        strokeWidth="9"
        strokeLinejoin="round"
        paintOrder="stroke"
      />
      <g stroke={INK} strokeLinecap="round" strokeLinejoin="round">
        <path d="M233 104c1-15 11-22 27-21-1 15-11 23-27 21z" fill="#6cc36a" strokeWidth="7" />
        <path d="m239 98 12-9" strokeWidth="3" />
      </g>
    </svg>
  );
}

function BallLines() {
  return (
    <g fill="none" stroke={INK} strokeWidth="9">
      <circle r="40" />
      <path d="M-40 0h80" />
      <circle r="12" fill="#fff" />
    </g>
  );
}
