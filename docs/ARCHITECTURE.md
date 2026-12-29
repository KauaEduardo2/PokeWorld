# Arquitetura

**Status: proposta, aguardando aprovação.** Nada foi implementado. Pesquisa feita em 2026-12-28.

## Resumo

Um único aplicativo Next.js, dividido internamente em módulos de negócio, com PostgreSQL. Um só código, uma só linguagem e uma só publicação.

```mermaid
flowchart LR
  U[Navegador] --> A[Next.js: telas e ações]
  A --> M[Módulos de negócio]
  M --> DB[(PostgreSQL)]
  M --> P[Porta do catálogo de cartas]
  P --> T[TCGdex]
  U -. imagens .-> T
```

## Stack

| Papel | Escolha | Versão | Motivo |
|---|---|---|---|
| Aplicação | Next.js + React | 16.5 / 19.3 | telas e servidor juntos; há projetos Next e React nesta máquina |
| Linguagem | TypeScript, modo estrito | **6.0** | o lint oficial do Next exige menos que 6.1 |
| Interface | Tailwind + shadcn/ui (Radix) | 4.3 | acessibilidade pronta; o visual é nosso, em tokens próprios |
| Banco | PostgreSQL | 18 | já instalado e em execução; bom para relatórios e integridade |
| ORM | Prisma | **7.10** | esquema legível e migrações; o Better Auth ainda não aceita a 8 |
| Autenticação | Better Auth | 1.7 | sessões no próprio banco, sem serviço pago |
| Validação | Zod | 4.6 | mesmo esquema no formulário e no servidor |
| Gráficos | Recharts | 3.11 | suficiente para barras e linhas |
| Testes | Vitest, Playwright | 5.1 / 1.66 | regra e integração; fluxos no navegador |

A compatibilidade foi conferida pelas dependências declaradas no npm, ainda não por instalação. Confirmar na etapa 1.

**Estado:** dados vêm do servidor; filtros ficam na URL; formulários usam estado local. TanStack Query só entra na pesquisa de cartas. Não há necessidade atual de Redux ou Zustand.

### Alternativas avaliadas

- **ASP.NET Core + React:** sólida, mas exige dois projetos, contrato entre eles e duas publicações, para um só usuário. O SDK do .NET não foi encontrado no terminal. É a melhor opção se você preferir C#.
- **Vite + API Node separada:** mesma divisão, sem o ganho do .NET.
- **Drizzle no lugar do Prisma:** mais próximo do SQL; ainda em versão 0.x.
- **SQLite:** mais simples localmente, porém limita a publicação e os relatórios.

## Organização

```
src/
  app/                 rotas e telas; sem regra de negócio
  modules/
    cards/  decks/  sales/  expenses/  dashboard/
      domain/          regras e cálculos puros, sem banco nem React
      server/          casos de uso, consultas, autorização
      ui/              componentes do módulo
      index.ts         única porta de entrada para os outros módulos
  shared/              dinheiro, datas, erros, componentes base
  integrations/tcgdex/ único lugar que conhece a API externa
prisma/                esquema e migrações
tests/                 integração e navegador
```

Regras:

- Um módulo só importa outro pelo `index.ts`; o lint vai impedir atalhos.
- Dependência em um só sentido: Painel → Vendas → Decks → Cartas. Estoque entrará ao lado de Decks sem alterar Vendas.
- Alterações passam por: verificar sessão → validar com Zod → caso de uso → transação.
- Dinheiro é inteiro em centavos. Nunca ponto flutuante.
- O servidor recalcula custos e lucro; valores calculados no navegador são só exibição.

## Catálogo de cartas

### Por que não a Pokémon TCG API

A documentação oficial informa que ela está **descontinuada**: não aceita novos cadastros, e as chaves existentes funcionam só até 1º de março de 2027. Indica a migração para o Scrydex. Nos testes, 5 de 7 chamadas sem chave retornaram erro 500.

| | TCGdex (recomendada) | Scrydex |
|---|---|---|
| Custo | grátis, sem chave | a partir de US$ 29/mês, 5.000 créditos |
| Cartas em português | sim | não encontrado |
| Preços | EUR (Cardmarket) e USD (TCGplayer) | sim, com histórico |
| Código | aberto, licença MIT, pode ser hospedado por nós | fechado |

### O que foi medido na TCGdex

- 14.196 cartas em português; 1.164 sem imagem nesse idioma.
- As expansões regulares de 2023 a novembro de 2026 têm todas as imagens em português. **Faltam imagens de energias básicas e de parte das promocionais.**
- Resposta entre 0,5 e 1,6 s, com cabeçalho que impede cache HTTP. Cache nosso é obrigatório.
- Imagens WebP em 245×337 (cerca de 19 KB) e 600×825 (cerca de 73 KB), com cache longo.
- Informa a legalidade por formato. Nos dados, o Standard atual corresponde às marcas H, I e J.
- Não há limite numérico publicado nem garantia de disponibilidade. Pedem uso moderado e cache.

### Integração

- A interface `CardCatalog` (buscar, obter carta, listar expansões) isola o fornecedor. Trocar de API altera só `integrations/`.
- Chamadas saem do servidor, com tempo limite, uma nova tentativa e validação da resposta.
- Cache: pesquisas por 24 h e expansões por 7 dias. Se a API falhar, usa o último resultado disponível.
- Toda carta usada em um deck é gravada no nosso banco. Decks e vendas não dependem da API.
- Cadastro manual cobre carta ausente. Carta sem imagem recebe arte própria do sistema.
- Imagens são exibidas pelo endereço da TCGdex, sem cópia. Se o endereço sair do ar, os dados permanecem e a imagem não.

### Preços

Não encontramos API pública oficial com preços brasileiros; o que existe é raspagem da Liga Pokémon por terceiros, que não recomendamos sem autorização. **O custo é digitado por você, em reais.** Preços em EUR e USD podem aparecer depois como referência, com fonte e data, sem entrar no cálculo.

## Segurança

- Uma conta, sem cadastro público. Verificação de sessão em cada ação e consulta, não só na rota.
- Limite de tentativas no login; cookies seguros e `HttpOnly`.
- Segredos em `.env`, fora do Git, validados ao iniciar.
- Política de conteúdo libera imagens só do próprio site e da TCGdex.

## Testes

- **Unidade:** cálculos de custo, lucro, margem e regras de deck.
- **Integração:** casos de uso com PostgreSQL real em banco separado.
- **Contrato:** respostas gravadas da TCGdex; a suíte não depende da internet.
- **Navegador:** entrar, montar deck, vender, conferir o painel, com checagem de acessibilidade.

## Publicação

Adiada. A arquitetura roda em qualquer hospedagem com Node e PostgreSQL. **Backup automático e teste de restauração são obrigatórios antes de lançar dados reais**, mesmo em uso local.

## Fontes

- [Aviso de descontinuação da Pokémon TCG API](https://docs.pokemontcg.io/)
- [TCGdex: perguntas frequentes](https://tcgdex.dev/faq), [imagens](https://tcgdex.dev/assets), [preços](https://tcgdex.dev/markets-prices), [código](https://github.com/tcgdex/cards-database)
- [Scrydex: preços](https://scrydex.com/pricing)
