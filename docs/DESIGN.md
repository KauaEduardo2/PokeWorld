# Direção visual

**Status:** direção moderna e minimalista aceita em 2026-12-28. A header e os detalhes da terceira prévia foram aceitos em seguida. Prévia: `docs/design/previas/previa-3.html` (só no disco, fora do Git, por conter imagens de terceiros).

## Conceito: o Pokémon do deck dá o clima

A interface é quase toda papel, tinta e espaço. O universo Pokémon entra por **um lugar em cada tela**: a cena no topo, onde o Pokémon do deck sai da carta, em uma paisagem no tom dele. Outro deck, outro Pokémon, outro clima.

Isso atende aos dois pedidos ao mesmo tempo: presença do universo sem enfeite espalhado, e uso rápido, porque abaixo da cena tudo é funcional.

## O que mudou da primeira prévia

| Antes | Agora |
|---|---|
| menu azul em bloco | menu sem fundo, marcador em forma de carta |
| painéis com borda em volta de tudo | espaço e linhas finas |
| azul e amarelo fixos | neutros, com o tom vindo do deck |
| tema só na cor | silhueta, carta com brilho e cartas empilhadas |

## Elementos de assinatura

- **Logo:** `Logo`, em `shared/ui`: letras tortas com contorno grosso, um "o" que é Poké Bola e outro que é bola e mundo, raio no acento e folha. Desenho próprio, não a marca oficial. No celular fica em 48 px de altura, para não mudar o `--chrome`. O nome do negócio saiu do menu, a pedido do usuário; repensar quando houver mais de um negócio.
- **Cena:** header com paisagem em camadas, Pokémon colorido à frente da carta e um único número grande. Uma por tela.
- **Escolha do clima:** os decks mais vendidos aparecem na header; clicar em um troca Pokémon, carta e cores da página.
- **Parceiro:** o Pokémon escolhido fica no canto do menu e cresce a cada forma: 62%, 80% e 100% do espaço. Onde o canto não aparece, vira uma faixa no Painel.
- **Trilha:** silhuetas dos Pokémon do período caminham na paisagem do rodapé.
- **Poké Bola:** marca o item atual do menu e aparece em traço claro no fundo.
- **Carta com brilho:** a carta em destaque inclina e reflete ao passar o cursor, como uma carta holográfica.
- **Símbolos de energia:** os oficiais, recortados das cartas (`EnergySymbol`), sempre com o nome acessível no controle.
- **Pilha de cópias:** quatro cópias aparecem como quatro cartas sobrepostas.
- **Etapas em cartas:** o andamento da encomenda é mostrado com pequenas cartas.

## Cores

| Nome | Valor | Uso |
|---|---|---|
| Papel | `#FCFCFD` | fundo |
| Tinta / Tinta 2 | `#16181D` / `#5F6672` | texto, botão principal / apoio |
| Linha | `#E6E8EC` | divisões |
| Névoa | `#DDEDEB`, `#BEDAD6`, `#9CC6C1`, `#17595A` | céu, morros, texto e gráfico |
| Rosa | `#F7E4EA`, `#EBC6D2`, `#DDA6B8`, `#8A2F50` | idem |
| Azul | `#DFE9F8`, `#BCD0EE`, `#97B5E2`, `#234F91` | idem |
| Ouro | `#F8EDC8`, `#EAD48E`, `#DCBE62`, `#6E5200` | idem |
| Aviso | `#8A4B00` sobre `#FFF4E2` | pendências |
| Ganho | `#17704A` | lucro positivo |
| Situações | pares `-soft` e `-ink` em `globals.css` | neutro: orçamento; aviso: em montagem; info: concluído; sucesso: entregue; perigo: cancelada |

O tom vem do tipo de energia do Pokémon, dentro de um conjunto curto de tons prontos; sem Pokémon, névoa. Nos quatro tons, o texto colorido tem contraste mínimo de 5:1 sobre céu e morros. Cor nunca é o único sinal de estado.

## Tipografia

**Figtree**, hospedada com o sistema. Tem algarismos de largura fixa, conferidos por medição. Um número grande por tela; o resto entre 13 e 21 px.

## Movimento

- O Pokémon sai da carta ao abrir a tela ou trocar o clima e depois flutua devagar; as cartas importadas pousam em sequência curta.
- O resto só reage a ações: inclinar, abrir a pilha, pressionar.
- Quem prefere menos movimento não vê nenhuma animação.

## Estados

- **Vazio:** silhueta e uma ação. Ex.: "Nenhuma venda com esses filtros."
- **Pendência:** explica o motivo e mostra as opções com imagem.
- **Erro:** o que falhou e como seguir, sem perder o que foi digitado.
- **Carregando:** a mesma estrutura da tela final.
- **Carta sem imagem:** arte própria com nome e número.

## Padrões de tela

- **Listas:** busca e filtros no topo, guardados no endereço; quantidade encontrada anunciada; "Limpar filtros" só quando há filtro; "Mostrar mais" em vez de páginas. Números no topo resumem a lista filtrada.
- **Formulários:** `FormField` liga rótulo, ajuda e erro. Erros aparecem ao salvar, e o foco vai ao primeiro. Sair com algo digitado pede confirmação (`UnsavedGuard`); o "voltar" do navegador não é coberto.
- **Dropdown:** sempre o `Select` de `src/shared/ui/select.tsx` (`SelectField` nos filtros); o lint recusa `<select>` solto. A seta é própria, a 14 px da borda, igual ao recuo do texto. A lista aberta tem o mesmo contorno e raio do campo, com ✓ na opção escolhida. Abre para baixo, encolhendo se preciso; só sobe quando nem duas opções cabem. É o `<select>` nativo estilizado por CSS (`base-select`): navegador sem suporte mostra a lista do sistema.
- **Dropdown longo:** `short` limita a cinco opções visíveis e rola a partir daí. Usado em Expansão, no Estoque, e em "Mostrar", no Fichário.
- **Nova venda:** o nome do deck traz o Pokémon, a carta e o tom enquanto a pessoa digita. No celular, a cena fica acima dos campos.
- **Vendas:** a cena é a rota das encomendas, uma parada por etapa com o Pokémon dos decks que estão nela (até três, conforme a largura da parada). Orçamento mostra só a silhueta; entregue vira Poké Bola. Cada parada tem nome e quantidade, e clicar nela liga ou desliga o filtro de situação. As quantidades seguem a busca e o período, nunca a situação. O tom vem da venda mais recente da lista. Na lista, a miniatura é o desenho do Pokémon; sem ele, a carta inteira. O lixinho cancela com confirmação, e cancelada só aparece na situação Cancelada.
- **Cartas:** a cena mostra até três Pokémon à frente das próprias cartas, os das cartas mais caras da lista filtrada; sem Pokémon nela, só as cartas. O primeiro define o tom. Só decoração. O aviso de cartas em aberto no custo padrão é um botão que liga e desliga esse filtro.
- **Carta ampliada, legenda e abas de tipo:** `CardDialog`, `CardCaption` e `CategoryTabs`, em `catalog/ui`, servem a Cartas, Estoque e Deck Builder. O contorno de campos e botões é o token `control`.
- **Estoque:** a cena é a caixa onde as cartas ficam: as cinco últimas mexidas saem de dentro dela em leque, sem passar da lateral, e a carta nova cai na caixa. O Pokémon da mais recente define o tom. Cada carta mostra a pilha de cópias, o controle de quantidade, que também aceita digitar, e um aviso só sobre os decks: "Pode vender", "Todas em decks", "Faltam" ou "Confira a contagem"; sem deck que a use, nenhum. Quando o que sobra não cobre os orçamentos, uma linha discreta diz quanto eles pedem. Somar ou tirar não gera aviso flutuante; erro aparece na própria carta. Zerar não a tira do lugar até o filtro mudar. Ao adicionar, a cena encolhe para o campo ficar à vista.
- **Janela da carta no Estoque:** carta no centro, sobre a cena no tom dela, entre "Você tem" e o resultado; decks e orçamentos à esquerda, histórico à direita. No celular, a carta fica em cima e os dois quadros lado a lado. É o `Dialog` com `wide`: rola sem mostrar a barra, a pedido do usuário. O × preso no topo é o `DialogClose`. Cartas e Comprar seguem no `CardDialog`.
- **Lista de compras:** a cena é uma lojinha, com as três cartas mais caras que faltam na prateleira; a marcada como comprada some dela. O resumo das marcadas fica preso no topo, nunca no rodapé. O campo de valor começa vazio: vazio é pendência, e de graça se digita zero. O resultado de registrar ou desfazer aparece em um aviso fixo na página, que recebe o foco.
- **Quantidade com − e +:** `StepField`, em `stock/ui`, só desenha; cada tela guarda o texto e decide quando ele vale. **Pilha de cópias:** `CardLayers`. **Cópia recusada pelo navegador:** `CopyDialog`. **Avisos:** `panel-success`, `panel-warning` e `panel-danger`.
- **Montagem:** feita para uma mão, em 390 px. A carta inteira é o botão que separa uma cópia; "−" e "Todas" têm 48 px. O Pokémon da cena começa como silhueta e ganha cor de baixo para cima. Progresso e filtros ficam presos no topo; a carta separada só sai do filtro quando ele muda, para nada fugir de baixo do dedo. Erro aparece na própria carta.
- **Peças repetidas das cartas:** etiqueta é `Tag`, aviso de outra versão é `SpareHint`, o número lido em voz alta depois dos toques é `useSpoken`, e o × das janelas sem margem é `DialogClose`.
- **Entrar:** o campo ocupa a tela, e o formulário fica sobre o papel, que entra em curva pela direita; no celular, por baixo. Cores próprias de manhã, tarde e noite, mais vivas que os tons das cenas. Seis Pokémon em profundidades diferentes, cada um com uma chegada, em 2 s ao todo; depois só respiram. O formulário vale desde o começo. Com o teclado do celular aberto, o campo encolhe. Com menos movimento, todos já estão no lugar. A tela "Sem negócio" é a mesma `EntryScreen`, sem o grupo e parada. `Scenery` é o campo, `Team` é o grupo e `EntryScreen` só arruma os dois lados. Lado a lado é a variante `beside`, repetida por extenso nos três arquivos de CSS. Em tela baixa, a curva é mais rasa, para nenhum texto cair sobre o morro.
- **Sol das paisagens:** `BallOutline`, junto de `PokeBall`.
- **Nuvens e energias:** `Sky`, em `shared/ui`, e `EnergyMotes` (subindo) e `EnergyBurst` (saltando), em `catalog/ui`. Não repetir em cada cena.
- **Abas do Estoque:** `StockTabs`. Comprar é outra página; as outras duas trocam sem sair do lugar.
- **Fichário:** a cena é a mesa, no tom do primeiro Pokémon à vista, e o fichário ocupa a altura toda (`--chrome`). Capa verde-azulada com a logo do sistema, páginas escuras para as cartas saltarem, bolsos de plástico e argolas; desenho próprio, sem copiar uma marca. Todas as medidas saem de `--card`, a largura de uma carta. Duas páginas a partir de 1000 px em tela deitada; senão, uma. A página 1 fica à direita, em frente ao índice, que recebe o Mega Lucario quando sobra espaço. A capa abre sozinha ao entrar e ao escolher uma expansão ou um tipo, com a logo ou o símbolo dele. A virada leva 620 ms, ou 420 no celular. Com menos movimento, não há capa nem folha no ar. Para voltar, `BackLink` com `compact`: no celular, só a seta.
- **Carta fora do bolso:** `Dialog` no tamanho `bare`, sem papel: a `HoloCard` sai do bolso, que fica vazio, e volta para ele ao fechar. Nome, expansão e cópias; nunca o custo.
- **Insígnias:** o estojo é um objeto: casco no vermelho da logo e feltro verde-azulado. A que falta é um encaixe no formato dela, com o progresso em texto; a barra só reforça. Desenhos próprios em `badge-art.tsx`, com borda dourada igual em todas e contorno diferente em cada uma, para serem reconhecidas pequenas. No Painel, uma faixa com as oito.
- **Comemoração:** no centro, só quando há insígnia nova ou evolução do parceiro. Várias insígnias saem em uma só; com as duas coisas, primeiro as insígnias e depois a evolução. Espera a tela livre: nenhuma janela aberta, ninguém digitando e quase um segundo sem toques. A animação leva 3 s, os botões valem desde o começo e a janela fecha depois de 7 s à vista, menos para quem mexe nela. Com menos movimento, a insígnia já aparece encaixada, com um anel, e a janela só fecha quando a pessoa quiser.
- **Escolha do parceiro:** o Pokémon marcado aparece grande, no tom dele, com as formas que faltam em silhueta; a lista é um grupo de opções, que se percorre com as setas. A janela fecha só com o escolhido já no menu.
- **Evolução:** a cena escurece no tom do parceiro, a silhueta clara alterna as duas formas (no máximo três vezes por segundo), brilha e abre na nova. É CSS e espera as imagens. O título muda junto; o leitor de tela ouve só o final. Com menos movimento, mostra direto a forma nova. Sem imagem, a Poké Bola.
- **Wishlist:** a cena traz um time de seis Poké Bolas; os primeiros Pokémon diferentes da lista saem delas enquanto a pessoa digita, e o primeiro define o tom da página. Só decoração: não mostra cartas nem substitui a leitura da lista.
- **Deck Builder:** a página ocupa a tela e não rola; quem rola são o catálogo e o deck, cada um no seu espaço. No computador, catálogo à esquerda e deck à direita. No celular, o deck fica em cima e o catálogo é um painel que sobe sobre ele, com três alturas, por arraste ou botão. Clicar na carta soma uma cópia; o controle na borda soma e tira. O "+" barrado continua focável e diz o motivo. Importar é só colar e abrir; o que não tiver carta certa aparece como pendência no deck. Filtros ficam só na tela, fora do endereço, porque a página inteira é um rascunho.
- **Detalhes do Deck Builder:** nuvens e energias do tipo do Pokémon principal na cena, carta que voa até a Poké Bola ao entrar, time do deck no canto do menu (no lugar do parceiro) e energias saltando ao chegar a 60 cartas. O topo só avisa quantas cartas faltam ou passaram; a pedido do usuário, não lista as outras regras.
- **Testar mão:** `Dialog` no tamanho `stage`: até 1180 px, com as 7 cartas em uma linha; no celular, a tela inteira, três por linha, com os botões presos embaixo. O deck embaralha na cena, as cartas voam viradas e se revelam; os botões valem desde o começo. Básico tem contorno dourado e etiqueta. Sem Básico, a cena fica no tom de aviso e o título diz isso. A chance vem em número, frase e cartinhas riscadas. O botão fica no rodapé do deck e, no celular, na cena; bloqueado, mostra o motivo embaixo do nome.
- **Verso da carta:** `CardBack`, desenho próprio: a paisagem das cenas à noite, com a bola como lua, no tom do deck. Nunca o verso oficial.
- **Imagem da wishlist:** só é montada ao clicar em "Gerar imagem". Abre em tela própria, inteira e sem rolagem, para baixar ou tirar print; voltar mantém a lista. As colunas são as que deixam as cartas maiores naquela tela, e o PNG sai com a mesma arrumação. Os quadradinhos (`checkerboard`) indicam transparência e ficam só na tela. Quantidade acima de 1 vira um número na parte de baixo da carta. "Enviar no WhatsApp" é a ação principal; depois da cópia, uma linha sob a imagem diz o que fazer.
- **Dinheiro digitado:** formato `12,50`. Texto ambíguo, como `10.50`, é recusado com explicação.
- **Custo na lista:** salva ao sair do campo ou com Enter; Esc desfaz; apagar volta ao custo padrão, indicado abaixo do campo.
- **Botão de ligar e desligar:** `btn-secondary` com `aria-pressed`; ligado, fica em tinta. Não repetir as cores na tela.
- **Página que ocupa a tela sem rolar:** altura `100dvh` menos `--chrome`, medida definida junto do cabeçalho, em `(app)/layout.tsx`. Mudou a altura do cabeçalho, muda lá.
- **Janelas:** `Dialog` nativo, para ampliar uma carta ou confirmar algo que não dá para desfazer.
- **Situação da venda:** etiqueta sempre com texto; a cor só reforça.

## Imagens

Cartas vêm da TCGdex e, quando falta a imagem, da Limitless. As artes e silhuetas dos Pokémon vêm da PokéAPI, cujo aviso declara direitos da The Pokémon Company. Adequado para uso local; revisar antes de abrir a terceiros. As artes ficam atrás de uma camada própria, para que possam ser trocadas por ilustrações originais.

## Referências

- **Cartas de ilustração especial:** a arte ocupa o espaço e o texto recua.
- **Efeito holográfico em CSS:** o projeto [pokemon-cards-css](https://github.com/simeydotme/pokemon-cards-css) mostra o potencial. É GPL-3.0, então nosso efeito é código próprio.
- **Microinterações:** funcionais, curtas e sem atrasar a tarefa, conforme [Nielsen Norman Group](https://nngroup.com/articles/microinteractions).
