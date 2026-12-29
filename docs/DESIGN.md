# Direção visual

**Status: segunda proposta, aguardando aprovação.** Substitui a primeira, recusada pelo usuário. Prévia: `docs/design/previas/previa-2.html` (só no disco, fora do Git, por conter imagens de terceiros).

## Conceito: o Pokémon do deck dá o clima

A interface é quase toda papel, tinta e espaço. O universo Pokémon entra por **um lugar em cada tela**: a cena no topo, onde a silhueta do Pokémon do deck surge pelo canto e o fundo assume o tom dele. Outro deck, outro Pokémon, outro clima.

Isso atende aos dois pedidos ao mesmo tempo: presença do universo sem enfeite espalhado, e uso rápido, porque abaixo da cena tudo é funcional.

## O que mudou da primeira prévia

| Antes | Agora |
|---|---|
| menu azul em bloco | menu sem fundo, marcador em forma de carta |
| painéis com borda em volta de tudo | espaço e linhas finas |
| azul e amarelo fixos | neutros, com o tom vindo do deck |
| tema só na cor | silhueta, carta com brilho e cartas empilhadas |

## Elementos de assinatura

- **Cena:** faixa no topo com silhueta e um único número grande. Uma por tela.
- **Carta com brilho:** a carta em destaque inclina e reflete ao passar o cursor, como uma carta holográfica.
- **Pilha de cópias:** quatro cópias aparecem como quatro cartas sobrepostas.
- **Marcador de carta:** o item atual do menu e as etapas da encomenda usam pequenas cartas.

## Cores

| Nome | Valor | Uso |
|---|---|---|
| Papel | `#FCFCFD` | fundo |
| Tinta / Tinta 2 | `#16181D` / `#5F6672` | texto, botão principal / apoio |
| Linha | `#E6E8EC` | divisões |
| Tom Névoa | `#E3EFEE`, `#C9DFDC`, `#17595A` | fundo da cena, silhueta, texto e gráfico |
| Aviso | `#8A4B00` sobre `#FFF4E2` | pendências |
| Ganho | `#17704A` | lucro positivo |

O tom muda por deck, dentro de um conjunto curto de tons prontos. Cada tom terá contraste validado antes de entrar. Cor nunca é o único sinal de estado.

## Tipografia

**Figtree**, hospedada com o sistema. Tem algarismos de largura fixa, conferidos por medição. Um número grande por tela; o resto entre 13 e 21 px.

## Movimento

- A silhueta entra uma vez ao abrir a tela; as cartas importadas pousam em sequência curta.
- O resto só reage a ações: inclinar, abrir a pilha, pressionar.
- Quem prefere menos movimento não vê nenhuma animação.

## Estados

- **Vazio:** silhueta e uma ação. Ex.: "Nenhum deck ainda. Cole uma lista para começar."
- **Pendência:** explica o motivo e mostra as opções com imagem.
- **Erro:** o que falhou e como seguir, sem perder o que foi digitado.
- **Carregando:** a mesma estrutura da tela final.
- **Carta sem imagem:** arte própria com nome e número.

## Imagens

Cartas vêm da TCGdex. Silhuetas são geradas a partir das artes do repositório de imagens da PokéAPI, cujo aviso declara direitos da The Pokémon Company. Adequado para uso local; revisar antes de abrir a terceiros. As silhuetas ficam atrás de uma camada própria, para que possam ser trocadas por ilustrações originais.

## Referências

- **Cartas de ilustração especial:** a arte ocupa o espaço e o texto recua.
- **Efeito holográfico em CSS:** o projeto [pokemon-cards-css](https://github.com/simeydotme/pokemon-cards-css) mostra o potencial. É GPL-3.0, então nosso efeito é código próprio.
- **Microinterações:** funcionais, curtas e sem atrasar a tarefa, conforme [Nielsen Norman Group](https://nngroup.com/articles/microinteractions).
