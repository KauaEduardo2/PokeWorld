# PokéWorld

Sistema web para administrar um negócio de montagem e venda de decks de Pokémon TCG: do orçamento à entrega, com estoque, compras e lucro de cada deck.

![Tela de entrar, com um grupo de Pokémon reunido no campo ao lado do formulário](docs/images/entrar.webp)

![Next.js 16](https://img.shields.io/badge/Next.js-16-000?logo=nextdotjs)
![React 19](https://img.shields.io/badge/React-19-087ea4?logo=react&logoColor=white)
![TypeScript 6](https://img.shields.io/badge/TypeScript-6-3178c6?logo=typescript&logoColor=white)
![Tailwind CSS 4](https://img.shields.io/badge/Tailwind_CSS-4-0e7490?logo=tailwindcss&logoColor=white)
![Prisma 7](https://img.shields.io/badge/Prisma-7-2d3748?logo=prisma)
![MariaDB](https://img.shields.io/badge/MariaDB-10.4-003545?logo=mariadb)
[![Verificações](https://github.com/KauaEduardo2/PokeWorld/actions/workflows/ci.yml/badge.svg)](https://github.com/KauaEduardo2/PokeWorld/actions/workflows/ci.yml)

## O problema

Quem monta decks sob encomenda recebe uma lista de 60 cartas, calcula o custo, compra o que falta, separa tudo e entrega. Feito em planilhas e conversas, fica difícil responder ao básico: **quanto sobrou de cada deck, quais cartas estavam nele e o que ainda preciso comprar?**

O PokéWorld reúne esse caminho em um só lugar:

```mermaid
flowchart LR
  A[Lista do cliente] --> B[Orçamento]
  B --> C[Compra do que falta]
  C --> D[Montagem]
  D --> E[Entrega e Pix]
  E --> F[Lucro no painel]
```

## Por dentro do sistema

### Painel

O resultado do mês, os decks mais vendidos e as encomendas em andamento. As cores da página acompanham o Pokémon do deck escolhido.

![Painel com o lucro do mês, os indicadores e as encomendas em andamento](docs/images/painel.webp)

### Vendas e montagem

A lista é colada na própria venda, e o sistema reconhece cada carta, calcula o custo e acompanha as etapas. Na montagem, as cartas ganham cor conforme são separadas.

| Vendas | Montagem |
|---|---|
| ![Lista de vendas com as encomendas por etapa](docs/images/vendas.webp) | ![Montagem de um deck, com as cartas já separadas em destaque](docs/images/montagem.webp) |

### Estoque e compras

O estoque mostra as cartas, não só os nomes, e diz quantas dá para vender sem desfalcar uma encomenda. A lista de compras junta o que falta para todos os decks, com o custo estimado.

| Estoque | Lista de compras |
|---|---|
| ![Estoque com as cartas e a quantidade livre para venda](docs/images/estoque.webp) | ![Lista de compras com as cartas que faltam e o custo estimado](docs/images/compras.webp) |

### Fichário

A coleção em um álbum de nove bolsos por página, para folhear com o mouse, o dedo ou o teclado.

![Fichário aberto, com duas páginas de cartas organizadas](docs/images/fichario.webp)

### Deck Builder e mão inicial

Monta um deck do zero ou a partir de uma lista. Com as 60 cartas, dá para testar a mão inicial e ver a chance exata de começar sem um Pokémon Básico.

| Deck Builder | Testar mão |
|---|---|
| ![Deck Builder com o catálogo à esquerda e o deck completo à direita](docs/images/deck-builder.webp) | ![Mão inicial de sete cartas, com os Pokémon Básicos em destaque](docs/images/mao-inicial.webp) |

### Insígnias e parceiro

Oito insígnias marcam conquistas reais do negócio, como entregar cinco decks seguidos no prazo. Um Pokémon parceiro evolui conforme os decks são entregues.

![Estojo com seis das oito insígnias conquistadas](docs/images/insignias.webp)

### No celular

As telas se adaptam ao tamanho do aparelho, e não só encolhem: o fichário, por exemplo, passa a mostrar uma página por vez.

![Tela de entrar, painel e fichário em um celular](docs/images/celular.webp)

Há também a **Wishlist**, que transforma uma lista de cartas em uma imagem pronta para enviar no WhatsApp.

## Decisões de engenharia

- **Na dúvida, o sistema pergunta.** O importador confere sigla, número e nome, e só decide sozinho quando existe uma única carta possível. Em 12 listas públicas de torneio, com 296 linhas, aceitou 294, pediu escolha em 2 e não errou nenhuma.
- **O passado não muda.** Ao entregar uma venda, o custo de cada carta fica congelado. Reajustar preços depois não altera o lucro antigo.
- **Dinheiro em centavos inteiros.** Nada de número quebrado em cálculo financeiro, e o servidor recalcula tudo.
- **Dados separados por negócio.** O negócio vem da sessão, no servidor, e nunca do navegador. Chaves compostas no banco e testes com dois negócios reforçam a separação.
- **Repetir um pedido não duplica.** Registrar uma compra ou somar cartas leva uma chave própria. Se a resposta se perder na rede, tentar de novo não soma duas vezes.
- **Duas abas não se atropelam.** Cada venda tem uma versão: a aba desatualizada avisa em vez de apagar o que a outra gravou.
- **Catálogo próprio.** As cartas ficam copiadas no banco, e a busca funciona mesmo com a fonte externa fora do ar. Quando o formato do jogo muda, basta cadastrar a nova rotação, sem alterar código.
- **Só carrega o que usa.** As páginas trazem as encomendas abertas e os últimos seis meses; o histórico antigo só vem quando o filtro pede, e a tela não mostra um total parcial enquanto ele não chega.
- **A cópia do banco é testada.** Ela só é guardada depois de restaurada em um banco auxiliar e comparada, tabela por tabela, com o original.
- **Acessibilidade testada.** As telas passam por verificação automática nos testes, funcionam pelo teclado e respeitam quem prefere menos movimento.

O motivo de cada escolha, com as alternativas descartadas, está em [docs/DECISIONS.md](docs/DECISIONS.md).

## Tecnologias

| Parte | Escolha |
|---|---|
| Aplicação | Next.js 16 (App Router, Server Actions) e React 19 |
| Linguagem | TypeScript 6, em modo estrito |
| Interface | Tailwind CSS 4, com componentes e animações próprios |
| Banco | MariaDB, com Prisma 7 e migrações versionadas |
| Login | Better Auth |
| Validação | Zod 4 |
| Testes | Vitest e Playwright, com axe para acessibilidade |

## Arquitetura

Um único aplicativo, dividido em módulos de negócio. Cada módulo separa regra, servidor e tela:

```
src/
  app/            rotas e páginas, sem regra de negócio
  modules/
    sales/        um exemplo: vendas
      domain/     regras puras, sem banco nem React
      server/     casos de uso e consultas
      ui/         componentes
  shared/         dinheiro, datas, erros e componentes base
  integrations/   único lugar que conhece os serviços externos
```

Cada camada só usa as de baixo, e dois módulos não dependem um do outro na mesma camada. Não é só combinado: [um teste](src/architecture.test.ts) lê as ligações do código e falha se alguém quebrar a regra.

Toda alteração segue a mesma ordem: sessão, negócio, validação, regra e transação. Os detalhes estão em [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), e as tabelas, em [docs/DATABASE.md](docs/DATABASE.md).

## Testes

São 603 testes em três níveis:

| Nível | Quantidade | O que cobre |
|---|---|---|
| Unidade | 342 | custo, lucro, leitura de listas, regras de deck, insígnias e a arquitetura |
| Integração | 164 | gravação em um MariaDB real, separação entre negócios, pedidos repetidos e a cópia do banco |
| Navegador | 97 | uso real das telas em computador e celular, falhas de rede e acessibilidade |

A cada envio, o GitHub confere formatação, lint, tipos, unidade, integração com MariaDB e build. Os testes de navegador rodam nos pedidos para a `main`.

## Como rodar

Você precisa do **Node.js 24.11** ou mais novo e do **MariaDB** ligado, como o do XAMPP.

```bash
git clone https://github.com/KauaEduardo2/PokeWorld.git
cd PokeWorld
npm install
npm run db:setup      # cria os bancos, os usuários e os arquivos .env
npm run db:deploy     # cria as tabelas
npm run admin:create  # cria o primeiro acesso; a senha é digitada no terminal
npm run cards:sync    # baixa o catálogo de cartas, em cerca de 2 minutos
npm run dev           # abre em http://localhost:3000
```

O `db:setup` procura o MySQL em `C:/xampp/mysql/bin/mysql.exe`. Se o seu estiver em outro lugar, informe o caminho na variável `MYSQL_CLI`.

Para rodar os testes:

```bash
npm run db:deploy:test                # uma vez, prepara o banco de testes
npm test                              # unidade e integração
npm run build && npm run test:e2e     # navegador, com o Microsoft Edge
```

Para guardar e recuperar os dados:

```bash
npm run backup                                         # copia e confere; o `npm run dev` já faz uma por dia
npm run backup:restore -- backups/<arquivo>.sql        # explica a troca; com --confirmar, restaura
```

## Situação do projeto

O sistema roda localmente e cobre todo o caminho da encomenda. Os próximos passos são o uso no dia a dia, o registro de despesas e a publicação na internet.

## Créditos e aviso

Os dados e as imagens das cartas vêm da [TCGdex](https://tcgdex.dev), com apoio da [Limitless TCG](https://limitlesstcg.com). As artes dos Pokémon vêm da [PokéAPI](https://pokeapi.co).

Projeto independente, feito para estudo e uso próprio, sem vínculo com a Nintendo, a Creatures, a GAME FREAK ou a The Pokémon Company. Pokémon, os nomes e as imagens das cartas pertencem aos seus donos. As vendas e os clientes que aparecem nas imagens são fictícios.

## Autor

Feito por **Kauã Eduardo**, [@KauaEduardo2](https://github.com/KauaEduardo2).
