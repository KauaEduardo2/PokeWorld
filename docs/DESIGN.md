# Direção visual

**Status: proposta, aguardando aprovação.** Prévia: `docs/design/painel-previa.html`, com dados fictícios. É um estudo, não código do produto.

## Conceito

Uma mesa de trabalho para quem monta decks: densa, clara e rápida de ler. O tema aparece na estrutura e na cor, não em mascotes ou enfeites.

- **Régua de 60:** a assinatura do produto. Cada deck é uma faixa de 60 traços, um por carta, separada em Pokémon, Treinador e Energia. Identifica o deck de relance em tabelas e, no construtor, mostra quanto falta completar.
- **Conta do período:** o painel abre com a conta que leva do faturamento ao lucro líquido, em vez de uma coleção de cartões iguais.
- **Cartas são o único elemento ilustrado.** O resto da interface fica quieto.

## Cores

| Nome | Valor | Uso |
|---|---|---|
| Verso | `#203C7C` | navegação, ação principal, lucro |
| Marca | `#F5C518` | item atual e foco; nunca como texto |
| Mesa | `#EEF2F7` | fundo |
| Folha | `#FFFFFF` | superfícies |
| Tinta | `#17223B` | texto |
| Tinta 2 | `#56627A` | texto secundário |
| Pokémon / Treinador / Energia | `#2F62C9` / `#C77A0A` / `#B0478F` | só categorias de carta |
| Ganho / Perda / Atenção | `#17704A` / `#B3362E` / `#8A5A00` | só estados, sempre com texto |

O azul e o amarelo remetem ao verso da carta. O contraste de texto medido fica acima de 5:1. As cores de categoria passaram no verificador de daltonismo. Tema escuro fica para depois, com cores próprias validadas.

## Tipografia

**Hanken Grotesk** em tudo, hospedada junto com o sistema. Tem algarismos de largura fixa, necessários para alinhar valores; Cabin, Commissioner e Albert Sans foram testadas e reprovadas nisso.

Tamanhos: 13, 15, 17, 22, 26 e 36 px. Pesos 400, 500, 600 e 700. Valores em tabela usam algarismos de largura fixa, alinhados à direita.

## Espaço e forma

- Múltiplos de 4 px. Raio de 10 px em superfícies, 6 px em controles e 3 px em cartas.
- Bordas finas no lugar de sombras. Sombra só em elementos flutuantes.
- Controles de 40 px no computador e 44 px no celular.

## Navegação

Lateral fixa: Painel, Vendas, Decks, Cartas, Despesas; Estoque quando existir. No celular, barra no topo. "Registrar venda" sempre a um toque no painel.

Filtros ficam em uma linha acima do conteúdo e na URL, para poder salvar o endereço.

## Estados

- **Carregando:** mesma estrutura da tela final, sem saltos.
- **Vazio:** diz o que falta e oferece a ação. Ex.: "Nenhuma venda em dezembro. Registre a primeira."
- **Erro:** o que falhou e como seguir. Ex.: "A busca de cartas não respondeu. Tente de novo ou cadastre a carta."
- **Parcial:** mostra o que existe e marca o que falta, como carta sem imagem.
- **Sucesso:** confirma com o mesmo verbo do botão e oferece desfazer quando possível.

Movimento só em resposta a uma ação, respeitando a preferência de movimento reduzido.

## Referências

Princípios observados em análises de terceiros sobre produtos conhecidos, não cópia de telas:

- **Stripe:** valores alinhados à direita e gráfico como resumo da tabela.
- **Linear:** contenção e densidade.
- **Mercury:** tabelas de transações legíveis pela tipografia, sem decoração.

Fonte: [exemplos de painéis financeiros](https://adminlte.io/blog/fintech-dashboard-design-examples/) e [painéis de produtos reais](https://adminlte.io/blog/25-best-dashboard-design-examples-for-2026-real-products-principles/).
