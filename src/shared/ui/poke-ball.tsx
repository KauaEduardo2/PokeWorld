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
