/** Lista de objetos iguais com os nomes dos campos escritos uma vez só. Em listas grandes, metade do que viaja são nomes repetidos. */
export type Table<Row extends object> = { keys: (keyof Row)[]; rows: Row[keyof Row][][] };

export function toTable<Row extends object>(items: readonly Row[]): Table<Row> {
  const keys = Object.keys(items[0] ?? {}) as (keyof Row)[];
  return { keys, rows: items.map((item) => keys.map((key) => item[key])) };
}

export const fromTable = <Row extends object>({ keys, rows }: Table<Row>): Row[] =>
  rows.map((values) => Object.fromEntries(keys.map((key, index) => [key, values[index]])) as Row);
