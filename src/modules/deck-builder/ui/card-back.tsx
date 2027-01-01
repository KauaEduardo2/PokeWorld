/** Verso da carta, com desenho próprio: a paisagem das cenas à noite, com a bola como lua, no tom do deck. */
export function CardBack({ className = "", style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 126 176" className={`block w-full ${className}`} style={style}>
      <rect width="126" height="176" rx="6" fill="#fff" />
      <svg x="6" y="6" width="114" height="164" viewBox="6 6 114 164">
        <rect width="126" height="176" className="fill-tone" />
        <g fill="#fff">
          <circle cx="22" cy="26" r="1.6" />
          <circle cx="102" cy="22" r="1.3" />
          <circle cx="34" cy="62" r="1.2" />
          <circle cx="108" cy="70" r="1.7" />
          <circle cx="16" cy="92" r="1.3" />
          <circle cx="92" cy="98" r="1.1" />
        </g>
        <g className="fill-sky stroke-tone" strokeWidth="4">
          <circle cx="63" cy="62" r="27" stroke="none" />
          <path d="M36 62h54" />
          <circle cx="63" cy="62" r="7.5" />
        </g>
        <path className="fill-ground opacity-55" d="M0 128C22 104 40 106 62 120S98 98 126 114V176H0z" />
        <path className="fill-ground" d="M0 146C28 124 50 140 74 142S104 122 126 134V176H0z" />
        <path className="fill-hill" d="M0 164C30 150 60 158 84 160S112 150 126 156V176H0z" />
      </svg>
    </svg>
  );
}
