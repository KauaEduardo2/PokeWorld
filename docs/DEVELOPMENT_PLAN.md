# Plano de desenvolvimento

## Onde paramos

2026-12-28: MySQL e estilo minimalista aceitos; terceira prévia com a nova header pronta. **Aguardando aceite da header e autorização para iniciar.** Não há código.

**Próximo passo após o aceite:** etapa 1.

## Etapas do MVP

- [x] **0. Planejamento**
- [ ] **1. Fundação**
  - Next.js, lint, testes, banco, migrações
  - Login do administrador, primeiro negócio, isolamento entre negócios
  - *Pronto quando:* build, lint, tipos e testes passam, e um teste prova que um negócio não acessa o outro
- [ ] **2. Design system**
  - Tokens, componentes base, navegação, cena, estados, estrutura do painel com dados de exemplo
  - *Pronto quando:* conferido em celular e computador, por teclado e com contraste medido
- [ ] **3. Cartas e importador**
  - Rotação configurável, sincronização, busca, custos por carta
  - Importar lista, resolver pendências, criar e editar deck
  - *Pronto quando:* as listas reais do usuário importam sem nenhuma escolha errada silenciosa
- [ ] **4. Vendas**
  - Proposta, confirmação, andamento, pagamento, custo congelado, backup com restauração testada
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
- **MariaDB do XAMPP:** criar os bancos exige o acesso de administrador local. Se houver senha, o usuário a digita uma vez. Ver cuidados em `docs/ARCHITECTURE.md`.
- **TCGdex:** sem garantia; mitigada pelo catálogo local.
- **Versões:** Prisma 8 e TypeScript 7 ainda não servem para esta stack.
