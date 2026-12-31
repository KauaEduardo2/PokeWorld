/** Quem pediu menos movimento ao sistema. O CSS já se cala em globals.css; isto é para animação feita em código. */
export const prefersCalm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
