/** Recusa prevista pelas regras do negócio. A mensagem é escrita para a pessoa e pode aparecer na tela. */
export class BusinessError extends Error {}

/** `earned`: a ação completou uma insígnia ou fez o parceiro evoluir, e isso espera para ser comemorado. */
export type ActionResult<Value> = { ok: true; value: Value; earned?: true } | { ok: false; error: string };
