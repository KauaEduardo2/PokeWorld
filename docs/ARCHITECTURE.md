# Arquitetura

**Status:** Next.js, MySQL e TCGdex aceitos em 2026-12-28. Login e isolamento por negócio implementados. Catálogo local e importador implementados em 2026-12-29.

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
  A -. imagens .-> T
  A -. imagens .-> L[Limitless]
```

## Stack

| Papel | Escolha | Versão |
|---|---|---|
| Aplicação | Next.js + React | 16.5 / 19.3 |
| Linguagem | TypeScript, modo estrito | **6.0**: o lint do Next exige menos que 6.1 |
| Interface | Tailwind, com componentes próprios | 4.3 |
| Banco | MySQL, pelo MariaDB do XAMPP já instalado | 10.4.32 |
| ORM | Prisma, com `@prisma/adapter-mariadb` | **7.10**: o Better Auth ainda não aceita a 8 |
| Autenticação | Better Auth, plugins `organization` e `admin` | 1.7 |
| Validação | Zod | 4.6 |
| Gráficos | SVG próprio | |
| Testes | Vitest, Playwright | 5.1 / 1.66 |

Versões instaladas e conferidas por build e testes.

Dados vêm do servidor, filtros ficam na URL e formulários usam estado local. TanStack Query só se a busca de cartas ou o construtor precisarem.

## Organização

```
src/
  app/                 rotas e telas; sem regra de negócio
  modules/
    identity/          sessão, negócio atual, permissões e as telas de quem ainda não entrou
    catalog/           cartas, expansões, rotação, sincronização
    decks/             leitura da lista, custo e arte do deck
    sales/  expenses/  dashboard/
    stock/             cartas que o negócio tem e o histórico delas
    purchases/         lista de compras, registro e volta de uma compra
    badges/            insígnias: regras, conquista, estojo e a comemoração, que inclui a evolução do parceiro
    mascot/            Pokémon parceiro: linhas evolutivas, estágios, escolha e evolução
    wishlist/          imagem PNG de uma lista curta, sem gravar nada
    deck-builder/      montagem de um deck, sem gravar nada
    workspace/         estado do negócio no navegador: cartas, custos, vendas e estoque
      domain/          regras puras, sem banco nem React
      server/          casos de uso e consultas
      ui/              componentes do módulo
  shared/              dinheiro, datas, erros, componentes base
  integrations/        únicos lugares que conhecem TCGdex, Limitless e PokéAPI
prisma/  tests/
```

- Cada camada só usa as de baixo: `domain` < `server` < `actions.ts` < `workspace` < `ui`. Na mesma camada, dois módulos não dependem um do outro, nem por uma volta. A tela só alcança o servidor pelas ações. `src/architecture.test.ts` confere tudo isso (040); o lint impede que `app/` e `ui/` acessem o banco.
- Nas regras, o sentido é Compras → Vendas → Estoque → Decks → Catálogo. Nas telas, o Estoque usa duas peças de Vendas, para mostrar os decks que seguram cada carta; `stock/domain` e `stock/server` nunca importam de Vendas. Insígnias lê Vendas, Estoque e Compras; só as `actions.ts` deles a chamam, por `runRewardedAction`, depois da gravação. Insígnias chama o Parceiro, que nunca importa dela. Os módulos importam arquivos uns dos outros direto.
- Toda alteração passa por: sessão → negócio e permissão → validação → caso de uso → transação.
- Dinheiro é inteiro em centavos. O servidor recalcula tudo.
- As telas gravam por *server actions* (`server/actions.ts` de cada módulo), sempre dentro de `runAction`: sessão, validação com Zod e resposta `{ ok, value | error }`. Só recusa prevista (`BusinessError`) chega à tela; o resto vai para o log.
- O layout carrega cartas, custos, encomendas abertas e vendas dos últimos 6 meses; Vendas busca as antigas quando o filtro pede (039). O estoque é carregado só nas páginas dele. A de quantidades junta cliques seguidos em uma gravação; a de montagem também, com as cartas separadas lidas em cada página que as usa, fora do layout; a de compras calcula no navegador o que falta e grava só a compra; a do fichário só lê. Depois de gravar, a tela usa a venda devolvida pelo servidor. Outra aba busca a mudança ao voltar a ser usada, menos no formulário, e a versão da venda impede que ela sobrescreva algo.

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
| Energias básicas | 40, sem imagem na API; usam a fonte reserva |
| Siglas de expansão repetidas nesse recorte | nenhuma |

### Idioma

O código `pt-br` da TCGdex traz só 11 expansões, do jogo digital Pocket. **As cartas físicas em português estão no código `pt`.** Usaremos `pt`, com `en` como apoio e para importação. Nenhum outro idioma é consultado.

### Sincronização

- O catálogo permitido é pequeno, então fica copiado no nosso banco. A busca é local, rápida e funciona com a TCGdex fora do ar.
- A carga usa consultas filtradas por marca, com poucas chamadas simultâneas. Roda por `npm run cards:sync`: na primeira vez, ao sair uma expansão e ao mudar a rotação. Levou cerca de dois minutos.
- Carta que sai da rotação é marcada como inativa, nunca apagada: vendas antigas dependem dela.
- Resposta da API é validada. Falha no meio, ou resposta com menos da metade das cartas, mantém o catálogo anterior.
- **Imagens:** conferidas uma a uma na primeira vez, porque a TCGdex anuncia algumas que não existem. Ordem: português da TCGdex, português da Limitless, inglês da TCGdex, inglês da Limitless. A Limitless cobre as energias básicas e quase todas as promocionais. Só 10 cartas ficam sem imagem: 7 promocionais e as 3 Mew de letra da 30C.
- O catálogo inteiro vai para o navegador no primeiro carregamento: 3.421 cartas, 675 KB, ou 87 KB comprimidas (medido em 2027-01-01). Medido em 2026-12-29: ler uma lista leva menos de 1 ms e buscar, 9 ms. Rever se for para a internet.

### Wishlist

O navegador lê as imagens grandes direto da TCGdex e da Limitless, que permitem isso (CORS), e as desenha em um `canvas` transparente, só quando a pessoa pede. A tela mostra o próprio `canvas`; a conversão para PNG, que leva segundos em listas grandes, só acontece ao baixar. A tela da imagem é a mesma página com `?imagem` no endereço: voltar ou clicar no menu retorna à lista preenchida; recarregar, à lista vazia. A leitura da lista é a mesma da venda, no modo `loose`: quantidade opcional, sem esperar 60 cartas e mostrando só as linhas que dependem da pessoa. Limite de 60 cartas diferentes por imagem; as maiores saem reduzidas a 16 milhões de pixels, por causa do Safari do iPhone.

**WhatsApp:** o sistema só copia a imagem e abre `web.whatsapp.com` (`integrations/whatsapp.ts`); nada é enviado por ele (028). A cópia leva fundo branco, porque a transparência pode virar preto na conversa. A aba só abre depois da cópia, que o navegador recusa quando a página perde o foco; se ele barrar a aba, há um link no aviso. Medido em 2026-12-30: 0,8 s do clique à aba aberta, com 16 milhões de pixels. Copiar exige HTTPS ou `localhost`.

### Deck Builder

- **Regras:** `summarizeDeck` conta e `deck-rules.ts` decide o que barra mais uma cópia (4 por nome, 1 ACE SPEC). A lista exportada (`export-list.ts`) é o inverso de `readDeckList`, e um teste passa o catálogo de exemplo inteiro pelos dois.
- **ACE SPEC:** a TCGdex só marca a raridade, e as promocionais não a trazem; por isso a sincronização estende a marca a todas as impressões de mesmo nome.
- **Lista virtual:** são cerca de 2.200 cartas. A altura é a de todas, mas só entram na página as que estão perto da janela, e a que tem o foco do teclado. A conta fica em `domain/grid.ts`.
- **Rascunho:** lido do `sessionStorage` já no navegador e validado, porque qualquer um pode alterá-lo. Sair do sistema o apaga.
- **Mão inicial:** `decks/domain/opening-hand.ts` embaralha, dá as cartas e calcula, sem depender da tela. Os textos da janela (título, chance e avisos) saem de `deck-builder/domain/hand-texts.ts`, testados à parte. Cada mão tem um número, e a animação (`animate-hand.ts`) é cancelada quando ele muda (036).
- **Símbolos de energia:** recorte circular de cartas oficiais (`integrations/energy-symbols.ts`), pelo mesmo caminho das outras imagens.

### Artes dos Pokémon

A TCGdex fornece cartas, não a arte do Pokémon sozinho. Ela informa o número da Pokédex de cada carta, e com ele a [PokéAPI](https://pokeapi.co/docs/v2) devolve a arte.

- Formas Mega têm registro próprio (`lucario-mega`), escolhido pelo nome da carta. Sem correspondência segura, usa a forma comum.
- O número da arte é definido na sincronização. A imagem vem do site da PokéAPI, reduzida pelo Next.js.
- Fica em `integrations/pokeapi`. Se falhar, a cena aparece só com a carta.

### Preço na Liga Pokémon

O modal da carta e a lista de compras têm um link (`LigaLink`) para a página dela na Liga, onde o preço é consultado. O sistema só monta o endereço, em `integrations/liga-pokemon`: o site bloqueia acesso automático e não é consultado.

- Formato: nome em inglês, número e total impresso, mais sigla e número. Promocionais usam `∞` no lugar do total.
- O total impresso vem da sincronização (`card_sets.printed_total`).
- Conferido em 2026-12-29 com um [catálogo público de links](https://github.com/BrenoVns/pokemon), de outubro: 3.262 cartas idênticas. As 109 da DLR que faltavam nele seguem o mesmo formato, sem conferência.
- As outras 50 abrem a busca pelo nome, com outro texto no botão: energias básicas, três Mew de letra e impressões ausentes do catálogo. A sigla MEE, na Liga, é de outro produto.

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
| Impressão fora da rotação ou ausente, e uma só carta possível | `Boss's Orders PAL 172` | entra a versão simples, marcada como trocada; dá para escolher outra (029) |
| Idem, com cartas diferentes do mesmo nome | dois Pokémon homônimos | pede escolha |
| Carta fora da rotação | `Nest Ball SVI 181` | avisa que não há versão válida |
| Número ou sigla inexistente, sem carta com o nome | `TWM 999` | avisa que não achou |
| Linha não reconhecida | texto solto | mostrada, nunca ignorada |

Energia básica usa a impressão pedida; sem ela, a mais nova, porque todas valem o mesmo no jogo. Há equivalências de nome (`Basic {R} Energy`, `Basic Fire Energy` e `Fire Energy`), e promocionais podem vir com outra sigla (`PR-SV` no lugar de `SVP`).

A lista é colada na própria venda e relida a cada mudança do texto. A venda pode ser salva com pendências, mas não entregue com elas. Totais por categoria e o total de 60 são conferidos contra a lista.

Conferido em 2026-12-29 com 12 listas públicas de torneio: das 296 linhas, 294 foram aceitas e 2 pediram escolha (impressão antiga), sem nenhuma errada. Toda carta do catálogo também é reconhecida pela própria linha, em português e em inglês. **As listas reais do usuário definirão os testes definitivos.**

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

O banco é copiado uma vez por dia ao abrir o sistema, e cada cópia é restaurada e comparada antes de ser guardada (041). Ela fica no mesmo disco enquanto `BACKUP_DIR` não apontar para outro lugar. Para publicar depois: hospedagem com Node e MySQL 8 ou MariaDB em versão com suporte, HTTPS, revisão de segurança do isolamento e revisão de propriedade intelectual.

## Fontes

[Rotação 2026](https://www.pokemon.com/us/news/2026-pokemon-tcg-standard-format-rotation-announcement) · [Manual de torneios](https://www.pokemon.com/static-assets/content-assets/cms2/pdf/play-pokemon/rules/play-pokemon-tcg-tournament-handbook-en.pdf) · [TCGdex](https://tcgdex.dev/faq) · [Better Auth: organizações](https://www.better-auth.com/docs/plugins/organization) · [Better Auth: administração](https://www.better-auth.com/docs/plugins/admin) · [Aviso da API antiga](https://docs.pokemontcg.io/)
