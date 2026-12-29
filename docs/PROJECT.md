# Projeto

Atualizado em 2026-12-28. Itens marcados como *proposta* aguardam aprovação.

## Visão

**PokéWorld** (nome provisório): plataforma web para administrar um negócio de montagem e venda de decks de Pokémon TCG. Responde a uma pergunta: **quanto sobrou de cada deck vendido, e quais cartas estavam nele?**

## Como o negócio funciona

A venda é principalmente **sob encomenda**. O cliente envia uma lista, ou o vendedor cria uma e oferece. O fluxo central é:

lista (importada ou criada) → custo → preço → proposta → venda → lucro

## MVP

| Módulo | Entra no MVP |
|---|---|
| Cartas | busca em português e inglês, só cartas da rotação atual, custo manual por carta |
| Decks | criar, editar, importar lista, ver cartas, custo total, cartas sem custo |
| Vendas | proposta, encomenda, entrega, pagamento, taxas, frete, lucro, cartas congeladas |
| Painel | resultado do período, evolução, encomendas em andamento, últimas vendas, mais vendidos |
| Despesas | cadastro simples; necessário para o lucro líquido |
| Acesso | login do administrador principal, um negócio |

**Preparado, mas sem telas no MVP:** vários usuários, vários negócios, administração da plataforma.

**Fora do MVP:** estoque, regras completas de construção, exportar imagem da lista, publicação na internet, preços externos, cadastro de clientes, loja, emissão fiscal.

## Definições financeiras *(proposta)*

| Indicador | Cálculo |
|---|---|
| Faturamento | vendas pagas, pela data do pagamento, no fuso de São Paulo |
| A receber | vendas confirmadas e não pagas; fora do faturamento |
| Custo das cartas | custo congelado das cartas e materiais das vendas pagas |
| Lucro da venda | valor − custo − taxas − frete pago por você |
| Lucro bruto | faturamento − custo das cartas |
| Lucro líquido | soma do lucro das vendas − despesas do período |
| Margem líquida | lucro líquido ÷ faturamento |
| Ticket médio | faturamento ÷ vendas pagas |

- Carta sem custo nunca conta como zero em silêncio: o total aparece como incompleto.
- Venda devolvida sai do faturamento; taxas e fretes já pagos continuam como prejuízo.
- O lucro é gerencial. Não substitui apuração contábil ou fiscal.

## Requisitos confirmados

- Idiomas de carta: português do Brasil e inglês. Nenhum outro.
- Só cartas das marcas de regulação permitidas, configuráveis sem alterar código.
- Custos digitados em reais e preservados em cada venda.
- Importador que nunca escolhe uma carta duvidosa em silêncio e guarda o texto original.
- Dados separados por negócio desde o início.
- Uso local agora, com caminho aberto para publicação.
- Interface em português, confortável no celular, meta WCAG 2.2 AA.

## Em aberto

1. Listas reais exportadas, para os testes do importador.
2. Existe histórico de vendas para importar? Em que formato?
3. Há sinal ou pagamento parcial nas encomendas? O MVP prevê pago ou não pago.

## Riscos conhecidos

- **Propriedade intelectual:** nome, imagens e silhuetas envolvem marcas e obras da Pokémon. Em uso local a exposição é menor. **Reavaliar antes de abrir a outras pessoas ou cobrar pelo acesso.** Não é parecer jurídico.
- **TCGdex** é gratuita e sem garantia. Ver `docs/ARCHITECTURE.md`.
