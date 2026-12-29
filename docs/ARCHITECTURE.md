# Arquitetura

**Status:** Next.js, MySQL e TCGdex aceitos em 2026-12-28. Login e isolamento por negócio implementados. Catálogo local e importador são *propostas*.

## Resumo

Um único aplicativo Next.js, dividido em módulos de negócio, com MySQL. Roda em `localhost` e pode ser publicado depois sem mudar a estrutura.

```mermaid
flowchart LR
  U[Navegador] --> A[Next.js: telas e ações]
  A --> C[Contexto: usuário e negócio]
  C --> M[Módulos]
  M --> DB[(MySQL)]
  S[Sincronização do catálogo] --> T[TCGdex]
  S --> DB
  S --> P[PokéAPI]
  U -. imagens .-> T
```

## Stack

| Papel | Escolha | Versão |
|---|---|---|
| Aplicação | Next.js + React | 16.5 / 19.3 |
| Linguagem | TypeScript, modo estrito | **6.0**: o lint do Next exige menos que 6.1 |
| Interface | Tailwind + shadcn/ui (Radix) | 4.3 |
| Banco | MySQL, pelo MariaDB do XAMPP já instalado | 10.4.32 |
| ORM | Prisma, com `@prisma/adapter-mariadb` | **7.10**: o Better Auth ainda não aceita a 8 |
| Autenticação | Better Auth, plugins `organization` e `admin` | 1.7 |
| Validação | Zod | 4.6 |
| Gráficos | Recharts | 3.11 |
| Testes | Vitest, Playwright | 5.1 / 1.66 |

Compatibilidade conferida pelas dependências declaradas, ainda não por instalação.

Dados vêm do servidor, filtros ficam na URL e formulários usam estado local. TanStack Query só se a busca de cartas ou o construtor precisarem.

## Organização

```
src/
  app/                 rotas e telas; sem regra de negócio
  modules/
    identity/          sessão, negócio atual, permissões
    catalog/           cartas, expansões, rotação, sincronização
    decks/             listas, custos, importador
    sales/  expenses/  dashboard/
      domain/          regras puras, sem banco nem React
      server/          casos de uso e consultas
      ui/              componentes do módulo
      index.ts         única entrada para os outros módulos
  shared/              dinheiro, datas, erros, componentes base
  integrations/tcgdex/ único lugar que conhece a API
prisma/  tests/
```

- Dependência em um só sentido: Painel → Vendas → Decks → Catálogo. O lint impede atalhos.
- Toda alteração passa por: sessão → negócio e permissão → validação → caso de uso → transação.
- Dinheiro é inteiro em centavos. O servidor recalcula tudo.

## Vários negócios

Um banco, tabelas compartilhadas, `business_id` obrigatório em todo dado de negócio. O catálogo de cartas é comum a todos.

| Nível | Papéis | Pode |
|---|---|---|
| Plataforma | administrador, usuário | administrador gerencia usuários, negócios e rotação |
| Negócio | dono, gerente, leitura | conforme o papel, só dentro do próprio negócio |

- Administrar a plataforma **não** dá acesso automático às finanças de um negócio; para isso é preciso ser membro.
- O negócio atual vem da sessão e da associação no servidor, nunca de um campo enviado pelo navegador.
- Consultas só existem por funções que exigem o contexto do negócio.
- Chaves estrangeiras compostas impedem, no próprio banco, ligar dados de negócios diferentes.
- Testes criam dois negócios e provam que um não lê nem altera o outro.
- **Sem segunda barreira no banco:** MySQL e MariaDB não têm regras de acesso por linha como o PostgreSQL. A separação depende das três proteções acima, então os testes de isolamento cobrem toda consulta nova e são obrigatórios.

Cadastro público desligado (`disableSignUp`) e criação de negócios bloqueada (`allowUserToCreateOrganization: false`). Só duas rotas do Better Auth respondem: entrar e sair. Pedidos de outro site são recusados antes de contar no limite, e o token da sessão só sai no cookie protegido. A credencial de migração fica em `.env.migrate`, que a aplicação não carrega.

**Limite de tentativas:** 5 logins por minuto, somando todos os acessos, pois sem proxy o IP não é confiável. Ao publicar, configurar o cabeçalho de IP do proxy, ou uma pessoa poderia bloquear o login das outras.

## Catálogo de cartas

### Rotação, verificada em 2026-12-28

- **Marcas válidas no formato Padrão: H, I e J**, desde 10 de abril de 2026 nos eventos presenciais. A G saiu. Confirmado no [anúncio oficial](https://www.pokemon.com/us/news/2026-pokemon-tcg-standard-format-rotation-announcement) e nos dados da TCGdex.
- A marca K ainda não tem cartas na TCGdex. Não encontramos anúncio oficial da próxima rotação.
- As marcas ficam em uma tabela com data de início. Uma rotação futura pode ser cadastrada antes e entra em vigor sozinha.

**Exceções que uma regra só por letra quebraria:**

- **Energias básicas não têm marca** e são válidas. Entram por regra própria, das expansões SVE e MEE.
- **Impressões antigas** podem ser jogadas se a mesma carta tiver versão atual. Ex.: Boss's Orders PAL 172. Como a decisão é trabalhar só com as marcas atuais, o importador oferece a impressão válida equivalente.

### Números medidos

| Item | Resultado |
|---|---|
| Cartas H, I e J em inglês | 3.381 |
| Também em português | 3.340; 41 existem só em inglês |
| Sem imagem em português | 165, todas promocionais (SVP e MEP) |
| Energias básicas | sem imagem na API; usam arte própria |
| Siglas de expansão repetidas nesse recorte | nenhuma |

### Idioma

O código `pt-br` da TCGdex traz só 11 expansões, do jogo digital Pocket. **As cartas físicas em português estão no código `pt`.** Usaremos `pt`, com `en` como apoio e para importação. Nenhum outro idioma é consultado.

### Sincronização

- O catálogo permitido é pequeno, então fica copiado no nosso banco. A busca é local, rápida e funciona com a TCGdex fora do ar.
- A carga usa consultas filtradas por marca, com poucas chamadas simultâneas. Roda por comando e ao mudar a rotação.
- Carta que sai da rotação é marcada como inativa, nunca apagada: decks e vendas antigas dependem dela.
- Resposta da API é validada. Falha no meio mantém o catálogo anterior.

### Artes dos Pokémon

A TCGdex fornece cartas, não a arte do Pokémon sozinho. Ela informa o número da Pokédex de cada carta, e com ele a [PokéAPI](https://pokeapi.co/docs/v2) devolve a arte.

- Formas Mega têm registro próprio (`lucario-mega`), escolhido pelo nome da carta. Sem correspondência segura, usa a forma comum.
- A arte é buscada pelo servidor ao definir a capa do deck e guardada localmente, em tamanho reduzido.
- Fica em `integrations/pokeapi`. Se falhar, a cena aparece só com a carta.

## Cuidados com o MariaDB do XAMPP

Observado nesta máquina, sem alterar nada:

- **Modo estrito desligado.** Ele aceitaria valores cortados ou inválidos em silêncio. O PokéWorld liga o modo estrito na própria conexão, com teste que comprova.
- **Aceita conexões da rede, não só deste computador.** Recomenda-se limitar a `127.0.0.1`. É uma configuração do servidor, que também atende o banco `medcheck`; só mudar com autorização.
- **A série 10.4 não recebe mais correções.** Aceitável em uso local; exige versão atual antes de ir para a internet.
- O PokéWorld usa bancos e usuários próprios. O `medcheck` não é tocado.

## Importador de listas

1. **Ler:** cada linha vira categoria, quantidade, nome, sigla e número. O texto original é guardado intacto.
2. **Localizar:** por sigla e número, sem depender de zeros à esquerda.
3. **Conferir:** o nome da lista precisa bater com o da carta em inglês ou português.
4. **Classificar:** só o que bate por completo é aceito sozinho.

| Situação | Exemplo | Resultado |
|---|---|---|
| Tudo confere | `4 Dreepy TWM 128` | aceita |
| Nome diverge | `Dragapult ex TWM 131` (é Tatsugiri) | pede escolha |
| Impressão fora da rotação | `Boss's Orders PAL 172` | oferece as impressões válidas |
| Carta fora da rotação | `Nest Ball SVI 181` | avisa que não há versão válida |
| Número ou sigla inexistente | `TWM 999` | pede busca manual |
| Linha não reconhecida | texto solto | mostrada, nunca ignorada |

Energias precisam de equivalências próprias (`Basic {R} Energy`, `Basic Fire Energy` e `Fire Energy`), e promocionais podem vir com outra sigla (`PR-SV` no lugar de `SVP`).

Um deck pode ser salvo com pendências, mas uma venda não pode ser confirmada com elas. Totais por categoria e o total de 60 são conferidos contra a lista.

Um protótipo descartável com 16 linhas inventadas mostrou esses comportamentos em dados reais. **As listas reais do usuário definirão os testes definitivos.**

## Segurança

- Sessão e negócio verificados em cada ação e consulta, não só na rota.
- Limite de tentativas no login, cookies `HttpOnly`, segredos em `.env` fora do Git.
- Servidor escuta só em `localhost` enquanto o uso for local.
- Texto importado é dado não confiável: tamanho limitado e sempre exibido como texto.

## Testes

- **Unidade:** dinheiro, custo, lucro, leitura de listas.
- **Integração:** MariaDB real em banco separado, com isolamento entre negócios.
- **Contrato:** respostas gravadas da TCGdex; a suíte não usa a internet.
- **Navegador:** importar lista, resolver pendência, vender, conferir painel, com acessibilidade.

## Uso local e publicação

Backup automático com restauração testada é obrigatório antes de lançar dados reais, inclusive localmente. Para publicar depois: hospedagem com Node e MySQL 8 ou MariaDB em versão com suporte, HTTPS, revisão de segurança do isolamento e revisão de propriedade intelectual.

## Fontes

[Rotação 2026](https://www.pokemon.com/us/news/2026-pokemon-tcg-standard-format-rotation-announcement) · [Manual de torneios](https://www.pokemon.com/static-assets/content-assets/cms2/pdf/play-pokemon/rules/play-pokemon-tcg-tournament-handbook-en.pdf) · [TCGdex](https://tcgdex.dev/faq) · [Better Auth: organizações](https://www.better-auth.com/docs/plugins/organization) · [Better Auth: administração](https://www.better-auth.com/docs/plugins/admin) · [Aviso da API antiga](https://docs.pokemontcg.io/)
