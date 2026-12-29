# Projeto

Atualizado em 2026-12-28. Itens marcados como *proposta* aguardam aprovação.

## Visão

Plataforma web para administrar um negócio de montagem e venda de decks de Pokémon TCG. Centraliza vendas, custos, listas de cartas e resultado financeiro, e cresce por módulos.

A pergunta que o sistema precisa responder bem: **quanto sobrou de cada deck vendido, e quais cartas estavam nele?**

## Módulos

| Módulo | Conteúdo | Depende de |
|---|---|---|
| Cartas | pesquisa, imagens, expansões, raridades, filtros | API externa |
| Decks | listas, quantidades, custos, categorias, regras de formato | Cartas |
| Vendas | registro, pagamento, status, lucro, cartas exatas do deck vendido | Decks |
| Despesas *(proposta)* | gastos do negócio que não pertencem a uma venda | nenhum |
| Painel | indicadores, evolução, decks mais vendidos, últimas vendas | Vendas, Despesas |
| Estoque (futuro) | entradas, saídas, custo de aquisição, disponibilidade | Cartas, Decks |

**Despesas** não estava na lista original de módulos, mas sem ele não existe lucro líquido, só lucro bruto.

## Definições financeiras *(proposta)*

Valem as vendas com status Paga ou Concluída, pela data da venda, no fuso de São Paulo.

| Indicador | Cálculo |
|---|---|
| Faturamento | soma do valor cobrado |
| Custo das montagens | cartas + materiais (sleeves, caixa) dos decks vendidos |
| Lucro bruto | faturamento − custo das montagens |
| Lucro da venda | valor − custo da montagem − taxas − frete pago por você |
| Lucro líquido | soma do lucro das vendas − despesas − perdas |
| Margem líquida | lucro líquido ÷ faturamento |
| Ticket médio | faturamento ÷ número de vendas |
| A receber | vendas pendentes; não entram no faturamento |
| Parado em decks prontos | custo dos decks montados e não vendidos ("investimento em decks") |

Venda cancelada ou devolvida sai do faturamento e o deck volta a ficar disponível. Taxas e fretes já pagos continuam contando como prejuízo.

O lucro é gerencial. Não substitui apuração contábil ou fiscal.

## Requisitos transversais

- Interface em português do Brasil, valores em reais, uso confortável no celular.
- Acessibilidade: meta WCAG 2.2 AA.
- O registro de uma venda antiga não muda quando a lista do deck ou o preço da carta mudar.
- Falha da API de cartas não pode impedir consultar decks, vendas ou o painel.

## Fora do escopo por enquanto

Loja virtual, emissão fiscal, preço automático em reais, vários negócios no mesmo sistema, venda de cartas avulsas, cadastro de clientes.

## Em aberto

1. Só você usará, ou haverá funcionários ou outros negócios?
2. Os decks são montados sob encomenda, ficam prontos à espera de comprador, ou ambos?
3. Onde você registra as vendas hoje? Há histórico para importar?
4. O sistema precisa estar na internet desde o início ou pode começar só neste computador?
5. Você vende por marketplace, com taxa? Quais canais?

## Riscos conhecidos

- **Propriedade intelectual:** o nome PokeWorld e as imagens das cartas envolvem marcas e obras de terceiros. Em uso interno a exposição é menor. Antes de abrir ao público, reavaliar nome e imagens. Não é parecer jurídico.
- **API gratuita sem garantia:** ver `docs/ARCHITECTURE.md`.
