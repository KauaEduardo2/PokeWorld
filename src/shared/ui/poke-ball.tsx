/** Marca o item atual do menu. */
export function PokeBall({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="16" cy="16" r="14" fill="#fff" />
      <path d="M2 16a14 14 0 0 1 28 0z" fill="#d9373f" />
      <circle cx="16" cy="16" r="14" fill="none" stroke="currentColor" strokeWidth="3" />
      <path d="M2 16h28" stroke="currentColor" strokeWidth="3" />
      <circle cx="16" cy="16" r="5" fill="#fff" stroke="currentColor" strokeWidth="3" />
    </svg>
  );
}

/** A mesma bola só em contorno, grande e clara: o sol das paisagens. O traço segue a cor do texto. */
export function BallOutline(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" {...props}>
      <circle cx="50" cy="50" r="50" fill="#fff" fillOpacity="0.6" />
      <path d="M0 50h100" stroke="currentColor" strokeWidth="4" />
      <circle cx="50" cy="50" r="13" fill="#fff" stroke="currentColor" strokeWidth="4" />
    </svg>
  );
}
