# Plano de desenvolvimento

## Onde paramos

2026-12-28: etapas 1 e 2 na branch `feature/fundacao`, ainda sem commit do código.

Painel, Vendas, Decks e Cartas estão completos e navegáveis com dados fictícios. **Nada é salvo:** `src/modules/example/store.tsx` guarda as mudanças na memória da página, e recarregar desfaz tudo. As regras em `catalog`, `decks` e `sales` (pasta `domain`) já são as definitivas, com testes; as próximas etapas trocam só a origem dos dados.

O deck Gholdengo de exemplo está fora da rotação de propósito, para mostrar o aviso. Gardevoir ex saiu do formato e deu lugar à Mega Gardevoir ex.

**Próximo passo:** colher a opinião do usuário sobre as telas e começar a etapa 3. Ao ligar cada parte ao banco, remover o trecho correspondente de `src/modules/example`.

## Etapas do MVP

- [x] **0. Planejamento**
- [x] **1. Fundação**
  - Next.js, lint, testes, banco, migrações
  - Login do administrador, primeiro negócio, isolamento entre negócios
  - *Pronto quando:* build, lint, tipos e testes passam, e um teste prova que um negócio não acessa o outro
- [x] **2. Design system e telas com dados de exemplo**
  - Tokens, componentes base, navegação, cena, estados
  - Vendas, Decks, Cartas e Painel completos, sem gravar
  - *Pronto quando:* conferido em celular e computador, por teclado e com contraste medido
- [ ] **3. Cartas e importador**
  - Rotação configurável, sincronização, busca, custos por carta
  - Importar lista, resolver pendências, criar e editar deck
  - *Pronto quando:* as listas reais do usuário importam sem nenhuma escolha errada silenciosa
- [ ] **4. Vendas**
  - Proposta, confirmação, andamento, pagamento, custo congelado, correção de custo até a entrega, backup com restauração testada
  - *Pronto quando:* mudar deck ou custo não altera venda antiga, e o lucro confere com cálculo manual
- [ ] **5. Painel com dados reais**
  - Despesas, indicadores, períodos, evolução, encomendas
  - *Pronto quando:* cada indicador confere com uma base calculada à mão

## Por que o painel fecha o MVP

O usuário listou o painel antes de vendas, decks e cartas. A aparência dele sai cedo, na etapa 2. Os números dependem de vendas, que dependem de decks, que dependem de cartas. Ligá-lo antes exigiria dados provisórios e retrabalho.

## Depois do MVP

Regras de construção configuráveis, estoque, administração de usuários e negócios, publicação na internet.

## Bloqueios e riscos

- **Listas reais:** o usuário vai adicioná-las; necessárias para concluir a etapa 3.
- **MariaDB do XAMPP:** o usuário `root` está sem senha e o servidor aceita conexões da rede. Afeta também o `medcheck`; mudar só com autorização. Ver `docs/ARCHITECTURE.md`.
- **TCGdex:** sem garantia; mitigada pelo catálogo local.
- **Versões:** Prisma 8 e TypeScript 7 ainda não servem para esta stack.
