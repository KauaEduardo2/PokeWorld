/** Recusa prevista pelas regras do negócio. A mensagem é escrita para a pessoa e pode aparecer na tela. */
export class BusinessError extends Error {}

/** `earned`: a ação completou uma insígnia, que espera para ser comemorada. */
export type ActionResult<Value> = { ok: true; value: Value; earned?: true } | { ok: false; error: string };
