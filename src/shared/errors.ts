/** Recusa prevista pelas regras do negócio. A mensagem é escrita para a pessoa e pode aparecer na tela. */
export class BusinessError extends Error {}

export type ActionResult<Value> = { ok: true; value: Value } | { ok: false; error: string };
