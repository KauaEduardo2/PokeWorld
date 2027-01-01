const TIMEOUT_MS = 20_000;
const ATTEMPTS = 4;

const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** Busca com tempo limite. Repete só o que costuma passar sozinho: rede, excesso de pedidos e erro do servidor. */
export async function request(url: string, init: RequestInit = {}): Promise<Response> {
  for (let attempt = 1; ; attempt++) {
    let failure: string;
    try {
      const response = await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
      if (response.status !== 429 && response.status < 500) return response;
      failure = `resposta ${response.status}`;
    } catch (error) {
      failure = error instanceof Error ? error.message : String(error);
    }
    if (attempt === ATTEMPTS) throw new Error(`Falha ao consultar ${url}: ${failure}.`);
    await pause(500 * 2 ** attempt);
  }
}

export async function requestJson(url: string): Promise<unknown> {
  const response = await request(url);
  if (!response.ok) throw new Error(`Falha ao consultar ${url}: resposta ${response.status}.`);
  return response.json();
}

/** Processa a lista com poucos pedidos ao mesmo tempo, mantendo a ordem. */
export async function mapLimited<Item, Result>(
  items: readonly Item[],
  limit: number,
  run: (item: Item) => Promise<Result>,
) {
  const results = new Array<Result>(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const position = next++;
        results[position] = await run(items[position]!);
      }
    }),
  );
  return results;
}
