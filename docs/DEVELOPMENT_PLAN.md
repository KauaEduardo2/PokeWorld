# Plano de desenvolvimento

## Onde paramos

2027-01-01: **qualidade de portfólio (039, 040 e 041)** prontas, vindas da branch `chore/qualidade` e reunidas na `develop` e na `main`, com o README novo: carregamento menor, camadas conferidas por teste, testes de navegador divididos, cópia diária do banco, Prettier e verificações no GitHub. Sem migração. As verificações do GitHub nunca rodaram: só dá para saber se passam depois do primeiro envio. Falta o usuário escolher uma pasta fora deste disco para as cópias (`BACKUP_DIR`).

2027-01-01: **tela de entrar (038)** pronta, vinda da branch `feature/tela-de-entrar` e reunida na `develop`; o usuário já viu a tela, falta usar no celular. Sem migração e sem mudança no login. Os três protótipos estão em `docs/design/previas/tela-de-entrar.html`, só no disco. O teclado do celular foi testado só por simulação no navegador.

2026-12-31: **fichário (037)** pronto, vindo da branch `feature/fichario` e reunido na `develop`; falta o usuário conferir com as cartas dele. Sem migração. O protótipo está em `docs/design/previas/fichario.html`, só no disco. Segunda etapa, se ele quiser: página de favoritas, que pede tabela nova. A fluidez da virada não foi medida em um celular de verdade.

2026-12-31: **Testar mão (036)** pronto, vindo da branch `feature/mao-inicial` e reunido na `develop`; falta o usuário conferir com os decks dele. Sem migração. O protótipo está em `docs/design/previas/mao-inicial.html`, só no disco. Ideias para depois: a chance de abrir com uma carta escolhida e a página "Treino", que reaproveitaria as mesmas regras.

2026-12-31: **Pokémon parceiro (035)** pronto, vindo da branch `feature/mascote` e reunido na `develop`; o usuário já viu a animação, falta usar com entregas reais. A tabela `mascots` está nos dois bancos, criada depois de um backup restaurado e conferido (`backups/pokeworld-antes-do-parceiro-20261231.sql`). O protótipo está em `docs/design/previas/mascote.html`, só no disco.

2026-12-31: **insígnias (034)** prontas, vindas da branch `feature/insignias` e reunidas na `develop`; falta o usuário conferir. A tabela `badge_awards` está nos dois bancos, criada depois de um backup restaurado e conferido (`backups/pokeworld-antes-das-insignias-20261231.sql`). Ideia futura dele: um perfil na parte de baixo do menu, que poderia receber o estojo.

**Na limpeza do banco antes do uso real:** apagar também as insígnias ganhas com os dados de teste (tabela `badge_awards`), junto com vendas, compras e estoque. Se as vendas ficarem, as insígnias voltam sozinhas. O estágio do parceiro também precisa voltar ao começo: apagar a linha de `mascots`, depois das vendas; ele escolhe de novo e começa na primeira forma.

2026-12-31: **cartas livres no Estoque (033)** prontas, vindas da branch `feature/cartas-livres` e reunidas na `develop`; falta o usuário conferir com as encomendas dele. Sem migração. Se ele gostar da nova janela da carta, dá para levá-la a Cartas e Comprar.

2026-12-31: **logo no menu**, escolhida pelo usuário entre três desenhos, vinda da branch `feature/logo-menu` e reunida na `develop`. A tela de entrar segue com o nome em texto. As outras opções estão em `docs/design/previas/logo`, só no disco.

2026-12-31: **tela de montagem (032)** pronta, vinda da branch `feature/tela-de-montagem` e reunida na `develop`; falta o usuário usar com um deck real. O acesso pelo celular ficou fora, a pedido dele: hoje o sistema só abre neste computador, e abrir para a rede exige HTTPS (sem ele, criar vendas e copiar textos falham) e rever o banco, que aceita conexões da rede.

Antes: **lista de compras e registro de compra (031)** prontos, vindos da branch `feature/lista-de-compras` e reunidos na `develop`, criada a partir da `main` a pedido do usuário. A `main` tem o que veio antes, até o Estoque (030). Trabalho novo parte da `develop`.

**Migrações:** todas estão aplicadas em `pokeworld` e `pokeworld_test`. As de compras, de montagem, de insígnias e do parceiro foram aplicadas depois de um backup restaurado e conferido tabela a tabela. Servidor de desenvolvimento aberto antes de uma migração precisa ser reiniciado.

**Falta conferir:** a colagem da imagem da wishlist em um grupo real do WhatsApp e, na tela de Vendas, o selo "Trocada".

O banco `pokeworld` recebeu, a pedido do usuário, 8 vendas de exemplo (números 6 a 13, clientes "Cliente Exemplo A" a "H"). As entregues entram no faturamento do painel. Não são dados reais; antes do uso real, remover. Cópia anterior a elas em `backups/pokeworld-antes-das-vendas-exemplo-*.sql`, sem teste de restauração.

**Pendente em Vendas:** as Server Actions de venda não têm teste próprio.

Os exemplos saíram das telas e ficam em `tests/support/example`. O sistema é entregue sem vendas e com custo padrão nas cartas (022).

**Próximo passo:** uso real, depois de limpar os dados de teste do banco. A cópia de rotina já existe (041).

**Do usuário:** usar a lista de compras com encomendas reais; conferir a importação com listas dele; ele também citou outros detalhes da tela de vendas.

**Limite aceito na lista de compras (2026-12-31):** se um deck foi concluído sem as cartas dele no estoque, as próximas compradas contam primeiro para ele, e a lista continua pedindo a carta. O usuário decidiu não mudar a regra: as vendas atuais são de teste, e ele vai limpar o banco antes do uso real. Se acontecer depois, dar entrada das cartas do deck resolve.

**Conhecido:** abrir "Editar" logo após mudar a situação da venda, antes de a mudança gravar, abre o formulário com a versão anterior; ao salvar, o sistema recusa e diz que a venda mudou em outra aba. Nada se perde, mas é preciso recarregar. ao abrir para o celular, `useRefreshIfStale` compara o relógio do servidor com o do aparelho; com diferença acima de 5 s, recarrega demais ou de menos. A lista de compras sugere também versões fora da rotação, que a lista da venda não aceita. a lista de compras passa da largura em telas de 320 px. Os testes de navegador instáveis (busca em Cartas, lixinho de Vendas e Wishlist) foram tratados em 2027-01-01; as causas vieram da leitura do código, sem reproduzir as falhas antigas. O botão Voltar do navegador não avisa sobre formulário preenchido. No Deck Builder, arrastar o painel com mouse se perde se o primeiro movimento já sai do cabeçalho (inferido do teste; no toque não deve ocorrer).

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
  - Feito: orçamento, montagem com cartas separadas, entrega com Pix, cancelamento, custo congelado
  - Falta: o usuário conferir com vendas reais
  - *Pronto quando:* mudar custo não altera venda antiga, e o lucro confere com cálculo manual
- [ ] **5. Painel com dados reais**
  - Despesas, indicadores, períodos, evolução, encomendas
  - *Pronto quando:* cada indicador confere com uma base calculada à mão

## Por que o painel fecha o MVP

O usuário listou o painel antes de vendas e cartas. A aparência dele sai cedo, na etapa 2. Os números dependem de vendas, que dependem de cartas. Ligá-lo antes exigiria dados provisórios e retrabalho.

## Depois do MVP

Conferência das regras na venda, administração de usuários e negócios, publicação na internet.

## Bloqueios e riscos

- **Listas reais:** a leitura foi conferida com 12 listas públicas de torneio; falta o usuário testar as dele.
- **MariaDB do XAMPP:** o usuário `root` está sem senha e o servidor aceita conexões da rede. Afeta também o `medcheck`; mudar só com autorização. Ver `docs/ARCHITECTURE.md`.
- **TCGdex e Limitless:** sem garantia. As cartas ficam no banco; as imagens ainda vêm desses sites.
- **Versões:** Prisma 8 e TypeScript 7 ainda não servem para esta stack.
