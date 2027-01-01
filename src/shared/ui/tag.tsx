const tones = {
  success: "bg-success-soft text-success-ink",
  info: "bg-info-soft text-info-ink",
  neutral: "bg-neutral-soft text-neutral-ink",
  warning: "bg-warning-soft text-warning-ink",
} as const;

/** Etiqueta curta embaixo de uma carta. */
export const Tag = ({ tone, children }: { tone: keyof typeof tones; children: React.ReactNode }) => (
  <p className={`mt-1.5 self-start rounded-full px-2.5 py-0.5 text-sm font-semibold ${tones[tone]}`}>{children}</p>
);
