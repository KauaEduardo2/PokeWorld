# Plano de desenvolvimento

## Onde paramos

2026-12-30: tudo com commit na branch `feature/fundacao`, ainda sem merge na `main`: etapas 1 e 2, vendas refeitas (019), catálogo real (020), ajustes em Vendas, dropdown único e **custos e vendas gravados no banco (021)**. A `feature/wishlist` parte dela e tem a **página Wishlist pronta** (024), ainda sem merge, com a migração `20261230000000_card_gameplay_key` aplicada nos dois bancos e o catálogo sincronizado. As três branches estão no GitHub, em repositório público (023).

A `feature/deck-builder` parte da `feature/wishlist` e tem a **página Deck Builder pronta** (025), enviada ao GitHub e ainda sem merge, com a migração `20261230010000_card_deck_rules` aplicada nos dois bancos e o catálogo sincronizado. Servidor de desenvolvimento aberto antes dela precisa ser reiniciado.

A `feature/ajustes-tela-vendas` parte da `feature/deck-builder`, pois a `main` ainda não tem o código, para os ajustes da tela de Vendas. Feito, enviado ao GitHub e ainda sem merge: o topo temático com a rota das encomendas, o lixinho que cancela pela lista, canceladas fora da lista e o desenho do Pokémon como miniatura. Depois veio uma revisão do código de Vendas (simplificação, React, TypeScript e segurança), sem falha de segurança e com as limpezas aplicadas.

A situação Cancelada ignora o período.

A `feature/design-page-cartas` parte da `feature/ajustes-tela-vendas` e tem o **topo temático de Cartas** pronto, e o custo padrão de R$ 5,00 nos Pokémon ex (027), com lint, tipos, testes e build aprovados. Enviada ao GitHub e ainda sem merge.

A `feature/integracao-whatsapp-wishlist` parte da `feature/design-page-cartas` e tem o botão **Enviar no WhatsApp** na imagem da wishlist (028): copia a imagem e abre o WhatsApp Web. Enviado ao GitHub e ainda sem merge; falta o usuário conferir a colagem em um grupo real.

A `feature/ajustes-vendas-v2` parte da `feature/integracao-whatsapp-wishlist` e corrige os dropdowns que abriam para cima e a leitura de impressões antigas (029), com testes de unidade, lint, tipos e build aprovados. Com commit, sem push. Os de navegador passaram por inteiro em duas rodadas e falharam em outras três (o do lixinho em duas; em uma, outros quatro, que não se repetiram, de causa desconhecida). Falta conferir na tela o selo "Trocada".

O banco `pokeworld` recebeu, a pedido do usuário, 8 vendas de exemplo (números 6 a 13, clientes "Cliente Exemplo A" a "H"). As entregues entram no faturamento do painel. Não são dados reais; antes do uso real, remover. Cópia anterior a elas em `backups/pokeworld-antes-das-vendas-exemplo-*.sql`, sem teste de restauração.

**Pendente em Vendas:** as Server Actions de venda não têm teste próprio.

As migrações `20261229010000_costs_and_sales` e `20261229020000_set_printed_total` estão aplicadas em `pokeworld_test` e `pokeworld`. Os exemplos saíram das telas e ficam em `tests/support/example`. O sistema é entregue sem vendas e com custo padrão nas cartas (022).

**Próximo passo:** backup com restauração testada. Há só cópias avulsas em `backups/`, a última de antes das vendas de exemplo, sem teste de restauração. **Não há backup de rotina ainda**: até lá, não registrar vendas que não possam ser perdidas.

**Do usuário:** conferir a importação com listas dele; ele também citou outros detalhes da tela de vendas.

**Conhecido:** o teste de navegador de busca em Cartas falhou uma vez e passou nas 5 repetições; suspeita (não confirmada) de o campo ser recriado logo após "Limpar filtros". O teste do lixinho em Vendas falhou uma vez na suíte completa (a lista não recebeu o foco depois de cancelar) e passou em 4 execuções isoladas; causa não investigada. "Limpar filtros" perde o foco do teclado em Vendas e Cartas; o botão Voltar do navegador não avisa sobre formulário preenchido. No Deck Builder, arrastar o painel com mouse se perde se o primeiro movimento já sai do cabeçalho (inferido do teste; no toque não deve ocorrer).

## Etapas do MVP

- [x] **0. Planejamento**
- [x] **1. Fundação**
  - Next.js, lint, testes, banco, migrações
  - Login do administrador, primeiro negócio, isolamento entre negócios
  - *Pronto quando:* build, lint, tipos e testes passam, e um teste prova que um negócio não acessa o outro
- [x] **2. Design system e telas com dados de exemplo**
  - Tokens, componentes base, navegação, cena, estados
  - Vendas, Cartas e Painel completos, sem gravar
  - *Pronto quando:* conferido em celular e computador, por teclado e com contraste medido
- [ ] **3. Cartas e importador**
  - Feito: rotação configurável, sincronização, busca, importação com o catálogo real, pendências, custos por carta
  - Falta: o usuário conferir com as listas dele
  - *Pronto quando:* as listas reais do usuário importam sem nenhuma escolha errada silenciosa
- [ ] **4. Vendas**
  - Feito: orçamento, montagem, entrega com Pix, cancelamento, custo congelado
  - Falta: backup com restauração testada
  - *Pronto quando:* mudar custo não altera venda antiga, e o lucro confere com cálculo manual
- [ ] **5. Painel com dados reais**
  - Despesas, indicadores, períodos, evolução, encomendas
  - *Pronto quando:* cada indicador confere com uma base calculada à mão

## Por que o painel fecha o MVP

O usuário listou o painel antes de vendas e cartas. A aparência dele sai cedo, na etapa 2. Os números dependem de vendas, que dependem de cartas. Ligá-lo antes exigiria dados provisórios e retrabalho.

## Depois do MVP

Conferência das regras na venda, estoque, administração de usuários e negócios, publicação na internet.

## Bloqueios e riscos

- **Listas reais:** a leitura foi conferida com 12 listas públicas de torneio; falta o usuário testar as dele.
- **MariaDB do XAMPP:** o usuário `root` está sem senha e o servidor aceita conexões da rede. Afeta também o `medcheck`; mudar só com autorização. Ver `docs/ARCHITECTURE.md`.
- **TCGdex e Limitless:** sem garantia. As cartas ficam no banco; as imagens ainda vêm desses sites.
- **Versões:** Prisma 8 e TypeScript 7 ainda não servem para esta stack.
