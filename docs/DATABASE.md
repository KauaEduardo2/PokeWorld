# Banco de dados

**Status:** MySQL aceito em 2026-12-28; identidade, `audit_log`, catálogo, custos, vendas, estoque, compras e insígnias implementados; `expenses` ainda é *proposta*. MariaDB 10.4 do XAMPP com Prisma.

## Ideia central

- **Venda** tem nome de deck livre e a própria lista, editável até a entrega. Não há decks salvos.
- **Na entrega**, cartas e custos são congelados. Mudar o custo da carta depois não altera a venda.
- **Catálogo** é de todos; **custos, vendas e despesas** são de cada negócio.

```mermaid
erDiagram
  businesses ||--o{ members : tem
  users ||--o{ members : participa
  businesses ||--o{ card_costs : define
  businesses ||--o{ sales : realiza
  businesses ||--o{ expenses : paga
  card_sets ||--o{ cards : contem
  cards ||--o{ card_costs : custa
  cards |o--o{ sale_cards : usada_em
  sales ||--o{ sale_cards : lista
  sales ||--o{ sale_picks : separa
  cards ||--o{ sale_picks : separada_em
  businesses ||--o{ card_stock : guarda
  cards ||--o{ card_stock : estocada
  card_stock ||--o{ stock_movements : muda
  sales |o--o{ stock_movements : baixa
  businesses ||--o{ badge_awards : conquista
  businesses ||--o| mascots : escolhe
```

## Identidade (Better Auth)

`users` (com papel na plataforma), `sessions` (com negócio atual), `accounts`, `businesses` (as organizações do plugin), `members` (papel no negócio), `invitations`, `verifications` e `rate_limits`. Papéis gravados: `owner` (dono), `admin` (gerente) e `member` (leitura).

O esquema real está em `prisma/schema.prisma`. No MariaDB, JSON é texto longo com validação; no Prisma, declarar como `String @db.LongText` e escrever `JSON` na migração, ou a comparação acusa diferença falsa.

## Catálogo, comum a todos

**format_rotations** e **format_rotation_marks:** vale a linha mais recente já em vigor. A primeira, com H, I e J, é criada pela migração.

**card_sets** e **cards:** a chave é o identificador da TCGdex (`me02.5-142`). `image_url` guarda o endereço já escolhido e `artwork_id`, o número da arte na PokéAPI. `printed_total` é o total impresso da expansão: zero nas promocionais, vazio antes da primeira sincronização. `gameplay_key` resume o que a carta faz no jogo e é igual em todas as impressões dela (024). `stage` (`basic`, `stage1`, `stage2`), `trainer_type` (`supporter`, `item`, `tool`, `stadium`) e `is_ace_spec` servem às regras e aos filtros do Deck Builder (025); `is_ace_spec` vazio quer dizer "ainda não sincronizada". Preenchidas só por `npm run cards:sync`.

## Dados do negócio

Todas têm `business_id` obrigatório.

### Custos e vendas

**card_costs:** um custo por carta em cada negócio. Sem linha, vale o custo padrão, calculado na leitura (022). Não separa normal, reverse e holo: a lista importada não traz essa informação e nenhuma tela a usa.

**sales:** numerada por negócio (1, 2, 3...). Guarda cliente, deck, capa, situação, datas, valor, observações e o texto colado, intacto. `creation_key` impede que um envio repetido crie duas vendas; `version` impede que uma aba antiga apague mudanças de outra.

**sale_picks:** cópias de cada carta já separadas para uma venda em montagem ou concluída. Sem cópias, a linha não existe. Pode ter carta que a lista não pede mais: é a sobra que a tela aponta. Some na entrega e no cancelamento (032).

**sale_cards:** uma linha para cada linha da lista, inclusive as pendentes (sem carta) e as não entendidas (quantidade zero). `chosen` marca a impressão escolhida pela pessoa. Na entrega, recebe nome, sigla, número e custo da carta, que não mudam mais.

**Como grava:**

- O servidor relê a lista com o próprio catálogo. Do navegador vêm só o texto, as escolhas e os campos.
- Toda gravação passa por `writeInBusiness`, que confere o papel e trava a linha do negócio antes de ler. As gravações de um negócio entram em fila; as de outro não esperam.
- Criar: usa o próximo número e grava venda e linhas juntas. A mesma `creation_key` devolve a venda já criada.
- Editar: só antes da entrega e na versão atual; troca as linhas na mesma transação. Se texto e escolhas não mudaram, as linhas ficam como estavam.
- Entregar: confere pendências, congela e muda a situação em uma transação. O segundo clique é recusado.
- Cancelar: muda só a situação. Se já foi entregue, mantém data e custos.
- Quem tem papel de leitura não grava. Toda alteração vai para `audit_log`, sem nome do cliente nem observações.
- Carta que sair da rotação continua sendo carregada para o negócio que a tem em alguma venda ou no estoque.
- Data de entrega e de orçamento é o dia em São Paulo.

### Estoque

**card_stock:** quantidade atual de cada impressão no negócio. Ao acabar, a linha fica com zero, pois o histórico aponta para ela.

**stock_movements:** cada entrada ou saída, com a quantidade que ficou, o motivo (`manual`, `count`, `list`, `sale`, `sale_return`, `purchase`, `purchase_undo`), a venda ou a compra, o autor e a hora. Só recebe inclusões, e a soma de `delta` é sempre a quantidade atual. Por isso é a exceção ao `audit_log`: já é o registro da alteração.

- A tela envia a diferença, não o total, dentro de `writeInBusiness`: cliques e abas simultâneas somam certo.
- `operation_key` identifica o envio: repetido, devolve as quantidades gravadas sem somar de novo.
- A contagem digitada leva também o total esperado; se outra aba mudou a quantidade, é recusada.
- A baixa e a devolução acontecem na mesma transação que muda a venda.

### Compras

**purchases:** numerada por negócio. Guarda o frete, o autor, a hora e, se foi desfeita, quando (`undone_at`). Não é editada nem apagada.

**purchase_cards:** quantidade e valor pago por carta. `previous_cost_cents` é o custo próprio de antes; nulo, a carta estava no custo padrão.

- Registrar soma ao estoque, troca `card_costs` e grava o histórico em uma transação. `creation_key` repetida devolve o que foi gravado; com outro conteúdo, ou já desfeita, é recusada com o número da compra.
- Desfazer só vale para a mais recente ainda válida. Volta o custo anterior apenas onde o custo atual ainda é o que a compra gravou.
- Venda entregue não consulta `card_costs`, então nenhuma das duas a altera.

### Insígnias

**badge_awards:** uma linha por insígnia ganha no negócio, com `earned_at` e `celebrated_at`, vazia até a comemoração aparecer. A chave (negócio, insígnia) impede ganhar duas vezes. Só recebe inclusões e já guarda a data, então não há cópia em `audit_log`. O progresso não é gravado (034).

### Parceiro

**mascots:** no máximo uma linha por negócio. `pokemon` é a chave da linha evolutiva no código; `stage`, o maior estágio alcançado, e `celebrated_stage`, o maior já comemorado. O banco só aceita de 1 a 3, com o comemorado até o alcançado. Os estágios nunca descem. Troca de Pokémon não vai para `audit_log`: não afeta o negócio (035).

**expenses:** `spent_on`, `category`, `description`, `amount_cents`.

**audit_log:** `entity`, `entity_id`, `action`, `before`, `after`, `user_id`, `created_at`.

## Pagamento

Sempre Pix, integral, contado na entrega. Por isso `delivered_on` também é a data do faturamento, sem coluna de pagamento.

## Onde o banco fica

No MariaDB do XAMPP, já instalado neste computador e visível no phpMyAdmin:

- `pokeworld` para uso e `pokeworld_test` para testes;
- um usuário para o sistema, que só lê e grava dados, e outro para migrações.

Tabelas InnoDB em `utf8mb4_unicode_ci`: a busca encontra "Pokémon" ao digitar "pokemon".

Criados por `npm run db:setup`. O `pokeworld_shadow` é um banco auxiliar, usado pelo Prisma para conferir migrações. Pode sobrar nele a estrutura da última conferência; nunca há dados de uso.

**Nova migração:** gerar o SQL com `prisma migrate diff --from-migrations prisma/migrations --to-schema prisma/schema.prisma --script`, revisar, salvar em uma pasta nova e aplicar com `db:deploy`. Gerar **antes** de criar a pasta. Não usar `migrate dev`, que pode propor apagar o banco.

**Volta das migrações atuais:** só criam tabelas ou colunas opcionais; desfazer é removê-las, o que apaga os dados. A de compras também troca uma restrição de `stock_movements`; o caminho de volta está no próprio arquivo. O catálogo se refaz com `npm run cards:sync`.

## Quando o custo congela

- **Até a entrega:** acompanha a lista e os custos atuais. Pendências e custos no padrão só geram aviso.
- **Na entrega:** cartas e custos são copiados. Exige lista sem pendências.
- **Depois:** só por correção explícita, registrada em `audit_log`.

## Garantias no banco

- Chaves compostas com `business_id`: uma carta de venda não pode apontar para a venda de outro negócio.
- Quantidade maior que zero em toda linha com carta; valores entre zero e R$ 999.999,99.
- Entregue exige data de entrega; venda em aberto não pode ter uma.
- Linha congelada por inteiro ou nada.
- Venda não é apagada; é cancelada.
- Estoque entre 0 e 9.999; movimento nunca vazio e coerente com a quantidade que deixou; motivo de venda exige o número dela, e o de compra, o da compra, com entrada ao registrar e saída ao desfazer.
- Carta separada entre 1 e 9.999, só para venda do mesmo negócio.
- Compra com quantidade maior que zero, valores nunca negativos e cada carta uma vez só.
- Entrega em uma única transação, protegida contra clique repetido.

`CHECK` pode exigir SQL escrito à mão na migração.

## Índices iniciais

`sales(business_id, delivered_on)`, `sales(business_id, status)`, `expenses(business_id, spent_on)`, `cards(set_id, number)`, único, e `stock_movements(business_id, card_id, id)`, para o histórico. A busca roda no navegador, sem índice por nome. Outros só com medição.
