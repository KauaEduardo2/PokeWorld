# Projeto

Atualizado em 2026-12-28. Itens marcados como *proposta* aguardam aprovação.

## Visão

**PokéWorld** (nome provisório): plataforma web para administrar um negócio de montagem e venda de decks de Pokémon TCG. Responde a uma pergunta: **quanto sobrou de cada deck vendido, e quais cartas estavam nele?**

## Como o negócio funciona

A venda é principalmente **sob encomenda**. O cliente envia uma lista, ou o vendedor cria uma e oferece. O fluxo central é:

nome do deck e lista colada na venda → custo → preço → orçamento → montagem → entrega e Pix → lucro

Quase toda lista é diferente da anterior, então não existem decks salvos: cada venda tem a sua.

## MVP

| Módulo | Entra no MVP |
|---|---|
| Cartas | busca em português e inglês, só cartas da rotação atual, custo manual por carta, link para o preço na Liga Pokémon |
| Vendas | nome livre do deck, lista importada na venda, orçamento, montagem, entrega, lucro, cartas congeladas |
| Painel | resultado do período, evolução, encomendas em andamento, últimas vendas, mais vendidos |
| Estoque | cartas que a pessoa tem, com imagem, quantidade e histórico; o que falta para as encomendas; quantas dá para vender sem desfalcar um deck (033); baixa na entrega (030) |
| Montagem | na venda em montagem: o que já foi separado, o que há no estoque e o que falta comprar, carta por carta, com aviso antes de concluir faltando; salvo no servidor (032) |
| Compras | aba do Estoque: o que falta para as encomendas em montagem, com custo estimado, cópia em texto e imagem; registro do que foi comprado, que entra no estoque e define o custo, com volta (031) |
| Fichário | página do Estoque para folhear e mostrar a coleção, sem custo à vista e sem gravar nada (037) |
| Insígnias | oito marcos do trabalho com decks, permanentes, em um estojo com data e progresso; comemoração uma vez só (034) |
| Parceiro | um Pokémon escolhido entre oito, que evolui com 10 e com 30 decks entregues; troca livre, sem perder o progresso (035) |
| Despesas | cadastro simples; necessário para o lucro líquido |
| Wishlist | lista curta vira PNG transparente com as cartas lado a lado; opção de trocar full arts e promocionais pela versão comum; botão que copia a imagem e abre o WhatsApp Web |
| Deck Builder | monta um deck de 60 cartas do zero ou de uma lista importada, avisa quando não tem 60 cartas, testa a mão inicial e copia a lista; não salva decks |
| Acesso | login do administrador principal, um negócio |

**Preparado, mas sem telas no MVP:** vários usuários, vários negócios, administração da plataforma.

**Fora do MVP:** conferência das regras de construção na venda, publicação na internet, preços externos, cadastro de clientes, loja, emissão fiscal.

## Definições financeiras *(proposta)*

| Indicador | Cálculo |
|---|---|
| Faturamento | vendas entregues, pela data da entrega, no fuso de São Paulo |
| Custo das cartas | custo congelado das cartas e materiais das vendas entregues |
| Lucro da venda | valor − custo das cartas |
| Lucro bruto | faturamento − custo das cartas |
| Lucro líquido | soma do lucro das vendas − despesas do período |
| Margem líquida | lucro líquido ÷ faturamento |
| Ticket médio | faturamento ÷ vendas entregues |

- Carta sem custo próprio usa o padrão: R$ 5,00 se for Pokémon ex, R$ 0,01 se for energia básica e R$ 0,50 nas demais (022, 027). A venda avisa quantas estão assim.
- Linha da lista sem carta definida deixa o custo incompleto, nunca zero.
- Venda cancelada sai do faturamento, inclusive depois de entregue.
- Frete e taxas pagos pelo negócio não são descontados do lucro, por escolha do usuário (019). O frete das compras fica só anotado (031).
- O lucro é gerencial. Não substitui apuração contábil ou fiscal.

## Requisitos confirmados

- Idiomas de carta: português do Brasil e inglês. Nenhum outro.
- Só cartas das marcas de regulação permitidas, configuráveis sem alterar código.
- Custos digitados em reais e preservados em cada venda.
- Importador que nunca escolhe uma carta duvidosa em silêncio e guarda o texto original.
- Dados separados por negócio desde o início.
- Uso local agora, com caminho aberto para publicação.
- Interface em português, confortável no celular, meta WCAG 2.2 AA.

## Confirmado em 2026-12-28

- **Pagamento:** só Pix, integral, contado como recebido na entrega (revisto em 2026-12-29).
- **Histórico:** começa do zero; não haverá importação de vendas antigas.
- **Listas de deck:** o próprio usuário vai adicioná-las.

## Riscos conhecidos

- **Propriedade intelectual:** nome, imagens e silhuetas envolvem marcas e obras da Pokémon. Em uso local a exposição é menor. **Reavaliar antes de abrir a outras pessoas ou cobrar pelo acesso.** Não é parecer jurídico.
- **TCGdex** é gratuita e sem garantia. Ver `docs/ARCHITECTURE.md`.
