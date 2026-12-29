# Banco de dados

**Status:** MySQL aceito em 2026-12-28; identidade e `audit_log` implementados, o restante da modelagem é *proposta*. MariaDB 10.4 do XAMPP com Prisma.

## Ideia central

- **Deck** é a lista, editável.
- **Venda** guarda uma cópia congelada das cartas e dos custos. Editar deck, carta ou custo depois não altera a venda.
- **Catálogo** é de todos; **custos, decks, vendas e despesas** são de cada negócio.

```mermaid
erDiagram
  businesses ||--o{ members : tem
  users ||--o{ members : participa
  businesses ||--o{ card_costs : define
  businesses ||--o{ decks : possui
  businesses ||--o{ sales : realiza
  businesses ||--o{ expenses : paga
  card_sets ||--o{ cards : contem
  cards ||--o{ card_costs : custa
  cards |o--o{ deck_cards : usada_em
  decks ||--o{ deck_cards : lista
  deck_imports |o--o{ decks : origina
  sales ||--|{ sale_items : contem
  decks |o--o{ sale_items : inspira
  sale_items ||--|{ sale_item_cards : congela
```

## Identidade (Better Auth)

`users` (com papel na plataforma), `sessions` (com negócio atual), `accounts`, `businesses` (as organizações do plugin), `members` (papel no negócio), `invitations`, `verifications` e `rate_limits`. Papéis gravados: `owner` (dono), `admin` (gerente) e `member` (leitura).

O esquema real está em `prisma/schema.prisma`. No MariaDB, JSON é texto longo com validação; no Prisma, declarar como `String @db.LongText` e escrever `JSON` na migração, ou a comparação acusa diferença falsa.

## Catálogo, comum a todos

**format_rotations:** `format`, `effective_from`, `source_url`. **format_rotation_marks:** `rotation_id`, `mark`. Vale a linha mais recente já em vigor. Primeira linha: Padrão, H, I e J.

**card_sets:** `external_id`, `name_pt`, `name_en`, `abbreviation`, `release_date`, `symbol_url`.

**set_aliases:** `alias`, `set_id`. Ex.: `PR-SV` para SVP.

**cards:** `external_id` (único), `set_id`, `number`, `number_key` (sem zeros à esquerda), `name_pt`, `name_en`, `category`, `types` (JSON), `rarity`, `regulation_mark`, `is_basic_energy`, `dex_id`, `image_pt`, `image_en`, `active`, `synced_at`. Único: (`set_id`, `number_key`).

## Dados do negócio

Todas têm `business_id` obrigatório.

**card_costs:** `card_id`, `variant` (normal, reverse, holo), `unit_cost_cents`, `updated_at`. Único por negócio, carta e variante.

**decks:** `name`, `cover_card_id`, `tone`, `source_import_id`, `notes`, `archived_at`.

**deck_cards:** `deck_id`, `card_id` (vazio enquanto pendente), `category`, `variant`, `quantity`, `position`, `original_line`, `match_status` (confirmada, escolhida, pendente).

**deck_imports:** `raw_text`, `created_by`, `created_at`. Nunca é editado.

**sales:** `customer_name` (opcional), `status` (proposta, confirmada, em montagem, entregue, cancelada, devolvida), `quoted_on`, `confirmed_on`, `due_on`, `delivered_on`, `paid_on`, `payment_method`, `channel`, `fees_cents`, `shipping_cost_cents`, `notes`.

**sale_items:** `sale_id`, `deck_id`, `deck_name`, `price_cents`, `materials_cost_cents`, `cards_cost_cents`, `frozen_at`.

**sale_item_cards:** `sale_item_id`, `card_id`, `card_name`, `set_abbreviation`, `card_number`, `category`, `variant`, `quantity`, `unit_cost_cents`, `image_url`.

**expenses:** `spent_on`, `category`, `description`, `amount_cents`.

**audit_log:** `entity`, `entity_id`, `action`, `before`, `after`, `user_id`, `created_at`.

## Pagamento na hora

O pagamento é integral e registrado junto com a confirmação da venda, que preenche `paid_on`. A data continua separada do andamento porque a entrega pode ocorrer em outro dia. Pagamento parcial, se um dia existir, vira uma tabela de recebimentos.

## Onde o banco fica

No MariaDB do XAMPP, já instalado neste computador e visível no phpMyAdmin:

- `pokeworld` para uso e `pokeworld_test` para testes;
- um usuário para o sistema, que só lê e grava dados, e outro para migrações.

Tabelas InnoDB em `utf8mb4_unicode_ci`: a busca encontra "Pokémon" ao digitar "pokemon".

Criados por `npm run db:setup`. O `pokeworld_shadow` é um banco auxiliar vazio, usado pelo Prisma para conferir migrações.

**Nova migração:** gerar o SQL com `prisma migrate diff --from-migrations prisma/migrations --to-schema prisma/schema.prisma --script`, revisar, salvar em uma pasta nova e aplicar com `db:deploy`. Gerar **antes** de criar a pasta. Não usar `migrate dev`, que pode propor apagar o banco.

**Volta das duas primeiras migrações:** só criam tabelas; desfazer é removê-las, o que apaga os dados.

## Quando o custo congela

- **Proposta:** acompanha a lista e os custos atuais.
- **Confirmada:** cartas e custos são copiados. Exige lista sem pendências e todos os custos preenchidos.
- **Até a entrega:** o custo copiado pode ser corrigido para o valor realmente pago, com registro em `audit_log`.
- **Depois da entrega:** só por correção explícita, também registrada.

## Garantias no banco

- Chaves compostas com `business_id`: um deck de um negócio não pode aparecer na venda de outro.
- Quantidade maior que zero; valores não negativos.
- Venda confirmada não é apagada; é cancelada. Deck usado em venda é arquivado.
- Confirmação em uma única transação, protegida contra clique repetido.

`CHECK` pode exigir SQL escrito à mão na migração.

## Índices iniciais

`sales(business_id, paid_on)`, `sales(business_id, status)`, `expenses(business_id, spent_on)`, `cards(set_id, number_key)` e nomes de carta para busca. Outros só com medição.

## Evolução prevista

**Estoque:** `stock_movements` por negócio, carta e variante, ligado ao item vendido. Não altera as tabelas acima.
