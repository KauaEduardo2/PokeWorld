# Banco de dados

**Status: proposta, aguardando aprovação.** PostgreSQL 18 com Prisma.

## Ideia central

Três coisas diferentes, que não podem ser a mesma tabela:

- **Deck:** a lista, uma receita editável.
- **Montagem:** um deck físico, com as cartas e os custos daquele dia, copiados e congelados.
- **Venda:** a transação que entrega uma ou mais montagens.

Assim, editar a receita nunca altera uma venda antiga, a mesma receita pode ser vendida várias vezes com custos diferentes, e dá para saber quanto há parado em decks prontos.

```mermaid
erDiagram
  card_sets ||--o{ cards : contem
  decks ||--o{ deck_cards : lista
  cards ||--o{ deck_cards : usada_em
  decks ||--o{ deck_builds : origina
  deck_builds ||--|{ deck_build_cards : congela
  cards |o--o{ deck_build_cards : referencia
  sales ||--|{ sale_items : contem
  deck_builds ||--o{ sale_items : entregue_em
```

## Tabelas

**card_sets:** `id`, `provider`, `external_id`, `name`, `abbreviation`, `release_date`, `symbol_url`. Único: (`provider`, `external_id`).

**cards:** `id`, `provider` (tcgdex ou manual), `external_id`, `set_id`, `number`, `name`, `name_en`, `category`, `subtype`, `rarity`, `types`, `regulation_mark`, `image_url`, `synced_at`. Único: (`provider`, `external_id`). O nome em inglês ajuda na busca e na exportação de listas.

**decks:** `id`, `name`, `format`, `notes`, `cover_card_id`, `archived_at`, datas.

**deck_cards:** `deck_id`, `card_id`, `variant` (normal, reverse, holo), `quantity`, `unit_cost_cents`, `position`. Único: (`deck_id`, `card_id`, `variant`).

**deck_builds:** `id`, `deck_id`, `deck_name`, `status` (disponível, vendida, desmontada, perdida), `built_on`, `materials_cost_cents`, `cards_cost_cents`.

**deck_build_cards:** `build_id`, `card_id` (opcional), `card_name`, `set_name`, `set_abbreviation`, `card_number`, `category`, `image_url`, `variant`, `quantity`, `unit_cost_cents`.

**sales:** `id`, `sold_on`, `status` (pendente, paga, concluída, cancelada, devolvida), `payment_method`, `channel`, `fees_cents`, `shipping_cost_cents`, `notes`, datas.

**sale_items:** `id`, `sale_id`, `build_id`, `price_cents`, `released_at`. Preenchido no cancelamento ou na devolução, `released_at` libera a montagem para nova venda.

**expenses:** `id`, `spent_on`, `category`, `description`, `amount_cents`, datas.

**audit_log:** `id`, `entity`, `entity_id`, `action`, `before`, `after`, `user_id`, `created_at`. Guarda correções em vendas e despesas.

Mais as tabelas de usuário e sessão do Better Auth.

## Regras garantidas no banco

- Quantidade maior que zero; valores monetários não negativos.
- Uma montagem só pode estar em uma venda ativa: índice único parcial em `sale_items(build_id)` onde `released_at` é nulo.
- Montagem vendida não pode ser apagada. Deck com montagem é arquivado, não excluído.
- Registrar venda cria montagem, cópia das cartas, venda e item em uma única transação. Uma chave de idempotência evita duplicar por clique repetido.

O índice parcial e as restrições `CHECK` podem exigir SQL escrito à mão na migração.

## Valores calculados

Custo de linha, lucro e margem são calculados, não digitados. Só `cards_cost_cents` fica gravado, porque deriva de linhas congeladas. Se ele divergir da soma das linhas, é defeito.

## Índices iniciais

`sales(sold_on, id)`, `expenses(spent_on)`, `deck_builds(status)`, `cards(name)` e chaves estrangeiras. Outros só com base em consulta medida.

## Preparado para o Estoque

Entrará `stock_movements` (carta, variante, quantidade, custo, motivo, `build_id`). Montar consome e desmontar devolve. O saldo será a soma das movimentações. Não criar antes da etapa correspondente.
