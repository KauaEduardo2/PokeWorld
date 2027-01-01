# Histórico de alterações

Mudanças relevantes, mais recente primeiro. Categorias: Adicionado, Alterado, Corrigido, Removido, Segurança.

## Não lançado

### Corrigido

- 2027-01-01: depois de cancelar uma venda ou mudar a situação dela, o foco do teclado podia se perder; agora ele espera a tela mudar.
- 2027-01-01: "Limpar filtros" perdia o foco e podia apagar o que a pessoa começava a digitar na busca logo em seguida. Vale para Vendas, Cartas, Estoque e Compras.
- 2026-12-31: em campo estreito, a opção comprida de um dropdown passava por baixo da seta.
- 2026-12-31: com Esc repetido, o navegador fechava uma janela que ainda estava salvando, e um erro passava sem ser visto. Vale para todas as janelas.
- 2026-12-30: os dropdowns abriam para cima mesmo com lugar abaixo.
- 2026-12-30: impressão antiga, como a `Pokégear 3.0` de `SVI`, ficava pendente na venda e era aceita no Deck Builder; agora todas as listas leem igual (029).
- 2026-12-30: repetir a gravação de uma venda, quando a resposta se perdeu depois de uma rotação, deixa de acusar mudança em outra aba.
- 2026-12-30: um período inventado no endereço de Vendas vale como "Este mês".

### Alterado

- 2027-01-01: as páginas carregam só as encomendas abertas e os últimos 6 meses de vendas; as antigas vêm quando o filtro pede (039).
- 2027-01-01: código formatado com o Prettier, camadas conferidas por teste e testes de navegador divididos por assunto (040).
- 2027-01-01: novo visual da tela de entrar: seis Pokémon chegam a um campo que muda com a hora, viram-se enquanto a senha é digitada e pulam ao toque; a tela "Sem negócio" usa o mesmo campo, parado (038).
- 2026-12-31: o Pokémon do canto do menu deixa de mudar com o deck mais vendido e passa a ser o parceiro escolhido (035).
- 2026-12-31: a janela da carta no Estoque foi redesenhada: carta no centro, quantas há e quantas dá para vender dos lados, decks, orçamentos e histórico embaixo.
- 2026-12-31: os nomes do sistema e do negócio no menu dão lugar à logo do PokéWorld, desenhada para o projeto; em janela baixa, o filhote do menu some para "Sair" caber.
- 2026-12-31: a lista de compras não pede de novo a carta que já foi separada para um deck, mesmo que o estoque não a conte (032).
- 2026-12-30: o menu do celular passa a ter duas linhas, com seis itens.
- 2026-12-30: o custo padrão dos Pokémon ex passa de R$ 0,50 para R$ 5,00, inclusive nas vendas ainda não entregues.

### Adicionado

- 2027-01-01: cópia diária do banco ao abrir o sistema, conferida por restauração, e comando para restaurar (041).
- 2027-01-01: verificações automáticas no GitHub, ainda sem a primeira execução (040).
- 2027-01-01: README do projeto, com imagens das telas em `docs/images`, feitas com os dados fictícios dos testes.
- 2026-12-31: fichário: as cartas do estoque em páginas de nove bolsos, que viram por botão, teclado ou dedo, organizadas por expansão, tipo ou custo, com a logo da expansão escolhida e a carta ampliada ao tocar (037).
- 2026-12-31: "Testar mão" no Deck Builder: embaralha o deck de 60 cartas, mostra as 7 da mão inicial e os 6 prêmios, compra as próximas e diz a chance exata de sair sem Pokémon Básico (036).
- 2026-12-31: Pokémon parceiro: escolhido em uma lista de oito, evolui com 10 e com 30 decks entregues, com uma animação que aparece uma vez só, e comemora junto as insígnias novas (035).
- 2026-12-31: insígnias: oito marcos do trabalho com decks, com estojo próprio, resumo no Painel e uma comemoração quando uma delas é ganha (034).
- 2026-12-31: no Estoque, cada carta diz quantas cópias dá para vender sem desfalcar um deck encomendado, com filtro "Pode vender" e aviso ao tirar uma cópia que um deck usa (033).
- 2026-12-31: tela de montagem: na venda em montagem, "Separar cartas" abre o checklist do deck, feito para o celular, com o que já foi separado, o que há no estoque, o que falta comprar e a troca por outra versão que a pessoa já tem (032).
- 2026-12-31: venda concluída pode voltar para a montagem, e concluir com cartas por separar mostra antes o que falta.
- 2026-12-31: aba Comprar, no Estoque: junta o que falta para as encomendas em montagem, com custo estimado, quem pede, aviso de outra versão que a pessoa já tem, link da Liga Pokémon, cópia em texto e imagem (031).
- 2026-12-31: registro de compra: as cartas entram no estoque e o valor pago vira o custo de cada uma, com histórico e opção de desfazer a mais recente.
- 2026-12-30: página Estoque: as cartas que a pessoa tem, com imagem e quantidade, entrada rápida por sigla e número, lista colada, histórico de entradas e saídas e o que falta para as encomendas (030).
- 2026-12-30: a entrega da venda tira as cartas do estoque, e o cancelamento de uma entregue pergunta se elas voltaram.
- 2026-12-30: corrigido: uma linha com milhares de espaços na lista de cartas ocupava o servidor por quase um segundo.
- 2026-12-30: botão "Enviar no WhatsApp" na imagem da wishlist: copia a imagem e abre o WhatsApp Web, para colar nos grupos.
- 2026-12-30: topo temático em Cartas: os Pokémon das cartas mais caras da lista saem das próprias cartas e dão a cor da página; o aviso de custo padrão vira um botão que filtra.
- 2026-12-30: lixinho em cada venda da lista, que a cancela com confirmação; a lista passa a mostrar o desenho do Pokémon no lugar do recorte da carta, e as canceladas só aparecem na situação Cancelada, em qualquer período.
- 2026-12-30: topo temático em Vendas: a rota das encomendas mostra o Pokémon de cada deck na etapa em que está e filtra a lista ao clicar.
- 2026-12-30: página Deck Builder: monta um deck de 60 cartas do zero ou de uma lista, com limite de cópias e aviso das 60 cartas, e copia a lista no formato do Pokémon TCG Live.
- 2026-12-30: a sincronização passa a guardar estágio, tipo de Treinador e ACE SPEC.
- 2026-12-30: topo temático na Wishlist: os Pokémon da lista saem de seis Poké Bolas e dão a cor da página.
- 2026-12-30: página Wishlist: uma lista curta vira PNG transparente com as cartas lado a lado, em tela própria que cabe inteira para tirar print, com opção de trocar full arts e promocionais pela versão comum.
- 2026-12-29: link na carta ampliada para a página dela na Liga Pokémon, ou para a busca quando não há página conhecida.
- 2026-12-29: custo padrão de R$ 0,50 por carta e R$ 0,01 por energia básica, editável carta a carta, com aviso na venda e na entrega.
- 2026-12-29: custos e vendas gravados no banco, com isolamento por negócio, aviso de edição em duas abas e registro de alterações. O painel usa as vendas reais.
- 2026-12-29: catálogo real no banco (3.421 cartas H, I e J e energias básicas), com `npm run cards:sync`. A importação, a tela de Cartas e a arte do deck passam a usá-lo.
- 2026-12-29: filtro "Falta o custo nas vendas em aberto" em Cartas.
- 2026-12-28: telas completas com dados de exemplo, sem gravar: vendas (resumo, filtros, andamento, nova venda), decks (página, edição, duplicação, importação por lista) e cartas (filtros, custo na lista, carta ampliada). O painel usa as mesmas vendas.
- 2026-12-28: telas de painel, vendas, decks e cartas com dados de exemplo.
- 2026-12-28: login, primeiro administrador, contexto do negócio, registro de alterações e telas de entrada e início.
- 2026-12-28: planejamento do produto, com propostas de arquitetura, banco e design, e prévia visual do painel.
- 2026-12-28: `CLAUDE.md` e documentação inicial em `docs/`.

### Corrigido

- 2026-12-29: a importação não achava cartas fora dos exemplos e trocava a impressão das energias, que agora têm imagem.
- 2026-12-29: os números do topo de Vendas ignoravam a busca e a situação.
- 2026-12-29: sair do formulário de venda descartava o que foi digitado sem avisar.
- 2026-12-29: a busca podia perder letras ao digitar logo após clicar no menu.

### Alterado

- 2026-12-29: todos os dropdowns usam um componente único, com a seta afastada da borda e a lista aberta no design do sistema.
- 2026-12-29: lista de vendas vazia explica o motivo e oferece uma ação; Cancelada ganha cor própria.
- 2026-12-29: vendas refeitas: nome de deck livre, lista colada na própria venda, quatro situações, Pix e custos contados na entrega, arte pelo nome.
- 2026-12-28: projeto movido para `C:\dev\PokeWorld`, com repositório Git próprio.
- 2026-12-28: planejamento revisto com as decisões do usuário e segunda direção visual.

### Removido

- 2026-12-29: dados de exemplo das telas; seguem só nos testes.
- 2026-12-29: telas de Decks, filtros de deck e pagamento, taxas, envio e devolução.
