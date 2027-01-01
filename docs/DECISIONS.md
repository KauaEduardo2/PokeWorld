# Decisões

Mais recente primeiro. Não apague decisões antigas: marque como substituída e aponte para a nova.

Formato: contexto, decisão, alternativas e consequências.

## 042. README público com imagens das telas

2027-01-01 · Aceita pelo usuário

- **Contexto:** o repositório é público, e a regra é não enviar imagens de terceiros (023). O README de portfólio precisa mostrar as telas, que têm cartas e Pokémon.
- **Decisão:** exceção só para `docs/images`, com prints feitos com dados fictícios e o aviso de autoria no README.
- **Consequência:** a regra continua para o resto. Se algum dono das imagens pedir, os prints saem.

## 041. Cópia do banco ao abrir o sistema, conferida por restauração

2027-01-01 · Aceita pelo usuário, que pediu para resolver o backup

- **Contexto:** só havia cópias feitas à mão, e uma cópia nunca restaurada não dá garantia.
- **Decisão:** `scripts/backup.mjs` copia o banco, restaura em `pokeworld_shadow`, compara a soma de cada tabela e só então guarda o arquivo. O `npm run dev` faz uma por dia; se falhar, avisa e abre o sistema. Ficam as 30 automáticas mais novas; as feitas à mão nunca são apagadas.
- **Restauração:** `npm run backup:restore` só troca os dados com `--confirmar`, e antes guarda o que havia.
- **Alternativa:** tarefa agendada do Windows. Descartada por ora: mexe no computador do usuário e falharia com o XAMPP desligado.
- **Limite:** a cópia fica no mesmo disco. `BACKUP_DIR` aponta para outro lugar, como uma pasta sincronizada com a nuvem; escolher essa pasta é do usuário. Dia sem abrir o sistema não tem cópia, e também não tem dado novo.

## 040. Camadas conferidas por teste, formatação automática e verificação no GitHub

2027-01-01 · Aceita pelo usuário, que pediu qualidade de portfólio

- **Contexto:** o sentido das dependências (003) dependia de revisão. Estoque e Vendas se importavam, e havia linhas com mais de 160 caracteres.
- **Decisão:** `src/architecture.test.ts` confere as camadas `domain` < `server` < `actions.ts` < `workspace` < `ui` e recusa volta entre módulos da mesma camada. O estado do estoque no navegador e o aviso de conquista foram para `workspace`. O Prettier formata o código com 120 colunas, e o lint limita os arquivos de `src` a 300 linhas de código.
- **GitHub:** `ci.yml` roda a cada envio. Os testes de navegador ficam em `navegador.yml`, só nos pedidos para a `main` e à mão, porque mostram imagens de sites de terceiros.
- **Alternativa:** regra de lint por pasta. Descartada: não enxerga voltas que passam por mais de um arquivo.
- **Limite:** uma tela pode usar a regra (`domain`) de qualquer módulo.

## 039. Vendas antigas só quando pedidas

2027-01-01 · Aceita pelo usuário, que pediu para reduzir o carregamento

- **Contexto:** toda página trazia todas as vendas, e a lista cresce para sempre.
- **Decisão:** o layout traz as encomendas abertas e o que foi encerrado nos últimos 6 meses, o mesmo período do gráfico do Painel, mais a contagem do resto. Vendas busca as antigas em "Todo o período" e em "Cancelada". Enquanto não chegam, os números não aparecem: parciais, pareceriam certos.
- **Catálogo:** continua indo inteiro, porque a busca roda no navegador. Passou a viajar em tabela, com os nomes dos campos uma vez só: de 1.353 KB para 675 KB, e de 103 KB para 87 KB comprimido, medido com 3.421 cartas.
- **Alternativa:** paginar Vendas no servidor. Adiada: a busca, a rota e os totais teriam de ser refeitos em SQL, sem volume que justifique.
- **Limite:** as insígnias ainda leem todo o histórico, no servidor, a cada entrega ou conclusão. "Todo o período" traz todas as antigas de uma vez.

## 038. Tela de entrar: equipe no campo, sem tocar no login

2027-01-01 · Aceita pelo usuário, entre três protótipos

- **Contexto:** o usuário quis a tela de entrar temática e viva, com um grupo de Pokémon. As outras direções eram uma fogueira à noite e uma Poké Bola que se abre.
- **Decisão:** seis Pokémon em um campo que muda de manhã, tarde ou noite, e o formulário sobre o papel, ao lado. A autenticação não mudou.
- **O que a tela pode saber:** nada do banco. O grupo é uma lista fixa em `identity/ui/team.tsx`, sem relação com o parceiro. Ele reage ao campo da senha estar em uso e ao resultado, nunca ao que foi digitado.
- **Hora:** o servidor desenha a manhã e o navegador troca pela hora local logo depois. À noite, há uma passagem curta do claro para o escuro ao abrir.
- **Imagens:** cada Pokémon só aparece com a imagem carregada, e a chegada começa em até 1,2 s, mesmo que uma demore. Sem elas, fica o campo.
- **Entrada:** o Painel é pedido assim que o login é aceito; a Poké Bola só cobre a espera.
- **"Sem negócio":** o mesmo campo, parado e sem o grupo.
- **Alternativas:** escolher a hora no servidor, que não sabe o fuso de quem abre; biblioteca de animação, desnecessária.
- **Limite conhecido:** nuvens, grama e respiração não param sozinhas nem têm botão de pausa, como nas outras cenas do site; só a preferência por menos movimento as para. A rigor, a WCAG 2.2.2 pede um controle.
- **Consequência:** as nuvens e as energias do Deck Builder viraram peças comuns (`Sky`, `EnergyMotes` e `EnergyBurst`).

## 037. Fichário: página própria, só para ver, sem custo

2026-12-31 · Aceita pelo usuário, depois de ver o protótipo

- **Contexto:** o usuário quer admirar a coleção e mostrá-la a clientes, como em um fichário de verdade. O Estoque é para trabalhar.
- **Decisão:** `/estoque/fichario` só lê. Páginas de nove bolsos, organizadas por expansão, tipo ou custo; cada expansão ou tipo começa em página nova, e as energias básicas ficam sempre no fim. A entrada é o botão "Ver fichário" no topo do Estoque, sem quarta aba.
- **Custo:** nunca aparece, nem na carta ampliada. "Maior custo" só muda a ordem.
- **Uma expansão só:** "Mostrar" filtra em vez de pular de página; a logo dela vai para a capa e para a abertura. Para pular sem filtrar, há o índice, que só existe com duas páginas à vista.
- **Logos:** o endereço é deduzido da imagem de uma carta e tentado em português e em inglês, sem guardar nada no banco. Em 2026-12-31, 16 das 22 expansões tinham; nas outras aparecem o nome e um Pokémon dela.
- **Virada:** a página muda na hora e a folha só acompanha, com CSS e a Web Animations API. Assim, toques seguidos não se misturam. Nenhuma biblioteca nova.
- **Alternativas:** favoritas na primeira página, que pedem tabela nova: ficaram para uma segunda etapa.
- **Consequência:** expansão sem logo gera dois pedidos que falham, uma vez por visita.

## 036. Testar mão: conta exata, em janela, sem gravar

2026-12-31 · Aceita pelo usuário, depois de ver o protótipo

- **Contexto:** ver no Deck Builder se o deck abre bem e qual a chance de a mão inicial vir sem Pokémon Básico.
- **Decisão:** as regras ficam em `decks/domain/opening-hand.ts`, com o sorteio recebido de fora, para servirem também a uma futura página de treino. A chance é a conta exata, C(60 − B, 7) ÷ C(60, 7), e não simulação. Os 6 prêmios saem sempre, virados. Mão sem Básico espera o toque da pessoa.
- **Janela, e não página:** é uma conferida rápida no meio da montagem. No celular, ocupa a tela inteira.
- **Fóssil não conta:** o livro de regras oficial diz que, na mão, ele não é Pokémon Básico, e o FAQ oficial japonês diz que não pode ser colocado na preparação.
- **Cinderace (MEG 28):** é Estágio 2, mas a habilidade permite começar com ele. A mão continua "Sem Pokémon Básico", com o aviso, e a tela mostra uma segunda chance contando com ele. É reconhecido por uma lista fixa de cartas; em 2026-12-31 era o único caso nos textos do catálogo.
- **Estágio desconhecido:** a chance vira "Incerta", com o nome da carta. Hoje nenhum Pokémon está assim.
- **Alternativas:** página própria e mão no lugar do catálogo, descartadas por atrapalhar a montagem ou encolher as cartas; chance de abrir com uma carta escolhida, deixada para depois.
- **Consequência:** outra carta com efeito parecido, ou uma reimpressão do Cinderace, precisa ser incluída à mão em `starterIds`.

## 035. Parceiro: um Pokémon por negócio, que evolui com as entregas

2026-12-31 · Aceita pelo usuário, depois de ver o protótipo.

- **Contexto:** o usuário quis completar as insígnias (034) com um Pokémon que evolui conforme os decks são entregues.
- **Decisão:** oito linhas evolutivas fixas em `mascot/domain/mascot.ts`, conferidas na PokéAPI. A segunda forma chega com 10 entregas e a terceira com 30. O Riolu, que só tem duas formas, termina em Mega Lucario, a pedido do usuário; as demais não usam Mega. Ralts termina em Gardevoir.
- **O que se guarda:** `mascots` tem o Pokémon, o maior estágio alcançado e o maior comemorado. Os estágios são do negócio: trocar não perde progresso nem repete comemoração, e cancelar uma entrega só aumenta o que falta.
- **Primeira escolha:** começa na forma que as entregas já dão, sem comemorar o que veio antes.
- **Quando evolui:** como as insígnias, depois da gravação e fora da transação, mas em conferência separada: continua com o estojo completo, e a falha de uma não atrapalha a outra.
- **Uma janela só:** primeiro as insígnias, depois a evolução; fechar a primeira leva à segunda. Vários estágios de uma vez viram uma evolução, até o mais alto. O menu só mostra a forma nova quando a janela fecha.
- **Lugar:** canto de baixo do menu, no lugar do filhote que mudava com o deck mais vendido. No celular e em janela baixa, uma faixa no Painel. As cores da página continuam seguindo o deck. No Deck Builder, o time do deck ocupa o canto.
- **Alternativas:** um brilho dourado no Lucario com 30 entregas, feito e trocado pelo Mega; um personagem do usuário ao lado do Pokémon, desenhado e descartado por ele; apelido, deixado fora; consultar a linha evolutiva na PokéAPI durante o uso, descartada pela dependência externa.
- **Limites:** se a página fechar entre a resposta do servidor e a janela, a animação se perde, mas a forma nova fica. Trocar de aba por mais de 10 s com a evolução aberta atualiza o menu antes de ela fechar. Tirar uma linha da lista deixa sem parceiro quem a escolheu.

## 034. Insígnias: permanentes, decididas depois da gravação

2026-12-31 · Aceita pelo usuário, depois de ver o protótipo.

- **Contexto:** o usuário quer uma gamificação simples, com insígnias ganhas por marcos reais do trabalho.
- **Decisão:** oito insígnias, com regras em `badges/domain/badge.ts`. O progresso é calculado dos dados; `badge_awards` guarda só o que foi ganho e o que já foi comemorado. Insígnia ganha não é tirada.
- **Quando confere:** depois que a venda, a compra ou o estoque já foi gravado, fora da transação. Toda mudança de situação confere, até o cancelamento, que pode completar a Pontual ou devolver cartas ao estoque. Falha na conferência vai para o log e nunca desfaz a ação; a insígnia sai na próxima conferência (ação que conta ou abertura do sistema), se a condição ainda valer.
- **Uma comemoração só:** a tela pede ao servidor, que entrega as novas e as marca como vistas com o negócio travado. A janela só aparece com a tela livre, conferida antes de perguntar e de novo antes de mostrar. Se a página fechar entre as duas, a animação se perde, mas a insígnia fica no estojo.
- **Regras:** R$ 500,00 exatos já dão a Lucro. Em Pontual, venda sem prazo não conta nem quebra a sequência. Lucro e Pontual valem pelo melhor mês e pela maior sequência; a tela mostra os atuais.
- **Lugar:** página própria, aberta pelo Painel. O usuário pensa em um perfil na parte de baixo do menu; quando existir, o estojo pode ir para lá.
- **Alternativas:** gravar dentro da transação, em que uma falha impediria a entrega; guardar contadores, que divergiriam das vendas. Descartadas.
- **Limites:** número digitado errado no estoque, ou compra desfeita depois, também dá insígnia para sempre. "Charizard" e "Charizard ex" contam como decks diferentes. A Oficina depende das cartas separadas, que somem na entrega: se a conferência falhar e o deck for entregue antes de outra, ela não sai por aquele deck. Tirar da lista de um deck concluído a carta que faltava completa a Oficina. Enquanto falta alguma insígnia, cada conferência lê todas as vendas; antes de publicar na internet, limitar chamadas repetidas.
- **Migração:** a primeira, `20261231020000_badge_awards`, foi aplicada sem o comando por erro na geração do arquivo. A tabela nasce na seguinte; a vazia fica, porque migração aplicada não é editada.

## 033. "Pode vender": o deck segura a lista inteira

2026-12-31 · Aceita pelo usuário, depois de ver o protótipo. Ajusta a 030: o Estoque passa a dizer quantas cópias estão comprometidas, ainda sem reservar nada.

- **Contexto:** quando pedem uma carta avulsa, o usuário precisa saber na hora quantas pode vender sem desfalcar um deck encomendado.
- **Decisão:** pode vender = estoque menos o que os decks seguram. Em montagem, o deck segura o que a lista pede ou, se for mais, o que já foi separado; em concluído, a lista inteira, sem somar as marcações que ficaram. É só leitura: calculado na tela, sem migração.
- **Diferença para a montagem (032):** lá a pergunta é "o que posso pegar para este deck?", e só o que outro deck já levou deixa de estar livre. Por isso o nome aqui é "Pode vender", e não "livres", palavra que a lista de compras usa com outro sentido.
- **Orçamento:** não segura cartas. A carta só avisa quando o que sobra não cobre o que eles pedem.
- **Tirar cópias de um deck:** avisa na própria carta quem fica sem, e não impede.
- **Alternativa:** contar como livres as cópias ainda não separadas. Descartada: vendê-las desfalcaria o deck.
- **Limites:** deck concluído com carta faltando mostra "Confira a contagem" mesmo com o estoque certo, porque a conta usa a lista inteira. Linha sem carta definida não entra na conta. O filtro "Faltam para encomendas" continua contando orçamentos.

## 032. Montagem: cartas separadas por venda, sem mexer no estoque

2026-12-31 · Aceita pelo usuário, depois de ver o protótipo. Ajusta a 019 (concluído pode voltar para em montagem), a 030 (carta separada deixa de ser livre para outro deck) e a 031 (cópia separada não é comprada de novo).

- **Contexto:** o usuário monta o deck com as cartas na mão e o celular na outra, e precisa saber o que já separou, o que tem e o que falta comprar.
- **Decisão:** `sale_picks` guarda quantas cópias de cada carta já foram separadas para cada venda em montagem. Fica fora de `sale_cards`, cujas linhas são refeitas quando a lista muda. Separar não gera movimento de estoque nem muda a versão da venda; a baixa continua na entrega. Entregar ou cancelar apaga as marcações.
- **Além do estoque:** pode, com aviso na carta, pois a contagem do estoque pode estar errada.
- **Lista mudou no meio:** o que ainda vale continua separado, e a tela aponta o que sobrou no deck. Linha sem carta definida conta como faltando.
- **Concluir faltando:** avisa e mostra o que falta, sem impedir. O servidor confere o número que a pessoa viu.
- **Outra versão da mesma carta:** a troca é feita na lista da venda, para o custo e a baixa saírem certos.
- **Toques:** cada gravação diz de quanto para quanto. Repetida, não soma de novo; se outro aparelho mudou a carta, nada é gravado e a tela mostra o número atual.
- **Alternativas:** marcar em `sale_cards`, que se perderia ao editar a lista; baixar o estoque ao separar, que exigiria devolver a cada desistência; impedir concluir faltando. Descartadas.
- **Limite aceito:** se dois aparelhos somam a mesma cópia no mesmo instante, conta uma só. Erra para menos, e a pessoa vê.

## 031. Compra registrada define o custo da carta

2026-12-31 · Aceita pelo usuário, depois de ver o protótipo. Ajusta a 005 e a 030, que dizia que o estoque não muda custo.

- **Contexto:** o usuário compra as cartas das encomendas e precisava saber o que falta, dar entrada no estoque e atualizar o custo sem digitar três vezes.
- **Lista de compras:** soma as encomendas em montagem e desconta o estoque. Orçamentos só entram a pedido. Decks concluídos ficam com as cópias deles antes, pois elas só saem do estoque na entrega, e não geram compra. Fica em uma aba do Estoque; nada dela é gravado.
- **Compra:** o valor é digitado por carta, e o último preço pago vira o custo, mesmo havendo cópias antigas mais baratas ou mais caras. O frete fica anotado, fora do custo e do lucro. Estoque, custo e histórico são gravados juntos, ou nada é.
- **Desfazer:** só da compra mais recente para trás; em outra ordem voltaria o custo de uma compra já desfeita. Recusado se as cartas já saíram do estoque. Custo alterado depois da compra é mantido.
- **Alternativas:** custo médio, mais fiel com estoque antigo, mas difícil de conferir de cabeça; dividir o frete entre as cartas. Descartadas pelo usuário.
- **Consequência:** vendas em aberto passam a usar o custo novo; as entregues não mudam. Carta comprada fora da lista entra por "Adicionar cartas", sem valor pago. O filtro "Faltam para encomendas" do Estoque conta também orçamentos e concluídos, então mostra mais que a lista de compras.

## 030. Estoque por impressão, com histórico e baixa na entrega

2026-12-30 · Aceita pelo usuário, depois de ver o protótipo. Ajustada pela 031: a compra registrada muda o custo.

- **Contexto:** o usuário quer saber quais cartas tem em casa, vendo as imagens, e o que entrou e saiu.
- **Decisão:** `card_stock` guarda a quantidade atual e `stock_movements`, cada mudança. A chave é a impressão: normal, reverse, holo, português e inglês contam juntas; full art tem número próprio e conta à parte. Entram as cartas do catálogo: H, I e J, incluindo energias especiais, mais as energias básicas.
- **Venda:** a entrega tira as cartas do estoque, com uma caixa já marcada que dá para desmarcar. Faltar carta avisa, mas não impede: sai o que houver. Ao cancelar uma venda entregue, a devolução só acontece se a pessoa marcar, e devolve exatamente o que a entrega tirou.
- **Cartas digitadas ou coladas:** ao contrário da lista de um deck (029), sem a impressão exata a pessoa escolhe. Aqui importa a carta que está na mão.
- **Alternativas:** calcular a quantidade somando o histórico a cada leitura, sem a primeira tabela: descartada, pois a trava de "nunca negativo" ficaria só na aplicação. Reservar cartas para encomendas: descartada; a tela só mostra o que falta.
- **Consequência:** duas tabelas novas, nenhuma alterada. O estoque não muda custo nem lucro. O histórico já guarda autor e hora, então não há cópia em `audit_log`.

## 029. Impressão antiga entra sozinha quando só há uma carta possível

2026-12-30 · Aceita, a pedido do usuário. Estende a todas as listas a regra que a 025 aplicava só no Deck Builder; ajusta a 013.

- **Contexto:** `4 Pokégear 3.0 SVI 186` entrava no Deck Builder e ficava pendente na venda, embora a leitura seja a mesma.
- **Decisão:** a regra passou para o leitor de listas. Sem a impressão pedida, se todas as opções em vigor são a mesma carta (`gameplay_key`), entra a versão simples, marcada como "Trocada" e com as outras impressões disponíveis. Homônimas e nome que não bate com o número continuam com a pessoa.
- **Alternativa:** manter a venda pedindo escolha. Descartada pelo usuário.
- **Consequência:** menos cliques. O custo usado é o da versão simples; custo próprio em outra impressão só vale se ela for escolhida. Vendas gravadas não mudam enquanto o texto e as escolhas não mudarem.

## 028. Wishlist no WhatsApp com envio assistido

2026-12-30 · Aceita, escolhida pelo usuário entre três opções

- **Contexto:** o usuário manda a imagem da wishlist, com a palavra "Want", nos grupos das lojas, e queria um clique que enviasse a todos.
- **Decisão:** o botão copia a imagem e abre o WhatsApp Web. A pessoa cola, escreve a legenda, escolhe os grupos e envia.
- **Alternativas:** API oficial da Meta, que exige conta comercial oficial, limita grupos a 8 participantes e, segundo relatos, não entra em grupos existentes; biblioteca não oficial (Baileys), que faria o envio direto, mas contraria as regras do WhatsApp e pode levar ao bloqueio do número.
- **Consequência:** sem dependência, credencial nem dado gravado. A pessoa repete a colagem em cada grupo.

## 027. Pokémon ex tem custo padrão de R$ 5,00

2026-12-30 · Aceita, a pedido do usuário

- **Contexto:** as cartas ex custam bem mais que R$ 0,50, e o padrão inflava o lucro. Ajusta a 022.
- **Decisão:** sem custo próprio, Pokémon ex (nome em inglês terminado em " ex") vale R$ 5,00. Calculado ao ler, em `withCost`, como os outros padrões.
- **Alternativa:** gravar R$ 5,00 nas cartas no banco. Descartada: passariam por custo conferido, sairiam do aviso e as ex novas ficariam de fora.
- **Consequência:** sem migração. Eram 614 cartas, nenhuma com custo próprio. Vendas não entregues passam a usar o valor novo; as entregues não mudam.

## 026. Cancelada sai da lista, e o lixinho cancela

2026-12-30 · Aceita, escolhida pelo usuário entre duas opções

- **Contexto:** vendas canceladas continuavam na lista, e o usuário quis um botão para tirá-las.
- **Decisão:** o lixinho da lista faz o cancelamento que já existia, com confirmação. Cancelada fica fora da lista e das últimas vendas do painel, e aparece escolhendo a situação Cancelada, que ignora o período: senão, uma encomenda aberta de mês anterior sumiria de "Este mês" ao ser cancelada.
- **Alternativa:** ocultar com volta, em uma coluna nova no banco. Descartada pelo usuário.
- **Consequência:** sem migração. Continua sem volta, e cancelar uma venda entregue a tira do faturamento.

## 025. Deck Builder sem gravar decks, com uma versão de cada carta

2026-12-30 · Aceita pelo usuário, depois de ver o protótipo

- **Contexto:** montar ou ajustar um deck de 60 cartas dentro das regras e levar a lista para a wishlist, a venda ou o Pokémon TCG Live. O usuário não quis salvar decks nem ver full art, reverse ou foil.
- **Decisão:** o deck em montagem fica na aba do navegador (`sessionStorage`), some ao fechá-la ou sair, e o resultado é a lista copiada. O catálogo mostra uma só versão de cada carta (`findSimpleVersions`): a comum mais nova, evitando a Celebração de 30 Anos, que traz um selo na arte. A lista importada é convertida para essas versões, e a tela diz quantas cartas trocou. Ela vai direto ao deck, sem conferência, a pedido do usuário: impressão antiga entra na versão simples quando todas as opções são a mesma carta; nome errado, homônimo ou carta desconhecida fica como pendência no deck. Três colunas novas em `cards` (`stage`, `trainer_type`, `is_ace_spec`) sustentam as regras e os filtros.
- **Alternativas:** guardar rascunhos no banco, descartada pelo usuário; usar uma biblioteca de lista virtual, dispensada porque a grade tem tamanho fixo e a conta cabe em um arquivo; tirar as regras só do nome da carta, descartada por errar em silêncio.
- **Consequência:** a impressão exportada pode ser outra que não a importada, com o mesmo efeito no jogo. As 74 cartas que só existem em versão especial aparecem assim mesmo. Fechar a aba perde o deck. A pedido do usuário, a tela só avisa do total de 60: um deck sem Pokémon Básico não recebe aviso.
- **Defeitos da fonte, achados na revisão:** a TCGdex marca como Básico 22 impressões de "ex" que são evolução; a sincronização usa o estágio das outras cartas do mesmo Pokémon (`catalog/domain/stage.ts`), com exceção de Mega Floette ex, que é Básico mesmo. E `gameplay_key` passa a incluir o tipo do Pokémon, porque dois Bronzor só diferem nele. Medido em 677 grupos: fraqueza e texto dos ataques não entram, pois a fonte os escreve diferente em impressões iguais.

## 024. Versão comum identificada pelo que a carta faz

2026-12-30 · Aceita: o usuário pediu a troca de full arts na wishlist, inclusive promocionais, e respondeu ao plano com a coluna nova

- **Contexto:** a wishlist troca full arts pela impressão comum. Só pelo nome, dois Pikachu ex virariam outra carta.
- **Decisão:** a sincronização grava em `cards.gameplay_key` um resumo de nome, HP, ataques e habilidades. Impressão especial é a que passa do total da expansão ou não tem total. A comum é a da mesma expansão ou, sem ela, a mais nova.
- **Alternativa:** comparar só o nome, sem coluna. Descartada por errar em silêncio.
- **Consequência:** das 883 full arts, 881 trocam; Sprigatito ex ASC 251 e Pikachu ex ASC 276 ficam como estão, com aviso. Das outras 225 especiais, 146 trocam. A imagem é montada no navegador, sem dependência nova, e nada é gravado.

## 023. Repositório público no GitHub

2026-12-30 · Aceita, a pedido do usuário

- **Contexto:** o repositório era só local. Foi recomendado que o remoto fosse privado.
- **Decisão:** público, em `github.com/KauaEduardo2/PokeWorld`.
- **Riscos informados e aceitos:** código, regras do negócio, e-mail dos commits, a anotação sobre o MariaDB desta máquina e o uso da marca Pokémon ficam visíveis a qualquer pessoa.
- **Consequência:** nada de segredo ou dado real no Git. Proteger o `root` do MariaDB e reavaliar a propriedade intelectual ficam mais urgentes.

## 022. Custo padrão até alguém ajustar

2026-12-29 · Aceita, a pedido do usuário

- **Contexto:** ninguém preenche 3.421 custos antes de vender. Fontes externas só têm preços em euro e dólar (005).
- **Decisão:** sem custo próprio, a carta vale R$ 0,50; energia básica, R$ 0,01, pois costuma ser dada. O padrão é calculado ao ler, em `withCost`, e não gravado: carta nova já nasce com ele. Custo digitado sempre prevalece; apagar volta ao padrão.
- **Alternativa:** gravar o valor em todas as cartas. Descartada porque não distinguiria o que foi conferido nem cobriria cartas novas.
- **Consequência:** carta cara esquecida no padrão infla o lucro, e a entrega congela esse valor. Por isso a venda e a confirmação de entrega dizem quantas cartas estão no padrão. Os dois valores valem para todos os negócios; viram configuração se surgir outro.

## 021. Custos e vendas gravados, uma gravação por vez em cada negócio

2026-12-29 · Aceita: o usuário aprovou as tabelas e a criação nos dois bancos

- **Contexto:** custos e vendas sumiam ao recarregar. Numeração, edição em duas abas e entrega precisam resistir a repetição e simultaneidade.
- **Decisão:** toda gravação trava a linha do negócio antes de ler. Venda tem versão, que barra a aba antiga, e chave de criação, que barra duplicata. Lista intocada mantém as cartas definidas, mesmo após uma rotação.
- **Alternativa:** travar só a venda e os custos de cada carta. Descartada: mais combinações de trava para um ganho que um negócio pequeno não percebe.
- **Consequência:** duas pessoas do mesmo negócio gravam em fila, por instantes. As telas buscam mudanças ao voltar para a janela, não em tempo real; o formulário aberto não se atualiza sozinho.

## 020. Catálogo no banco, com fonte reserva de imagens

2026-12-29 · Aceita: o usuário pediu as cartas reais e autorizou outras fontes

- **Contexto:** a TCGdex tem todas as cartas H, I e J, mas nenhuma imagem de energia básica e poucas de promocionais.
- **Decisão:** copiar o catálogo da TCGdex para o banco por comando. Imagem que falta vem da Limitless, em português quando existe.
- **Alternativas:** Scrydex, só em inglês; pokemontcg.io, sem as energias atuais. A Limitless tinha as 40 em português.
- **Consequência:** a Limitless não oferece API nem garantia; se a imagem sumir, a próxima sincronização a retira e volta a arte própria. O catálogo só se atualiza quando o comando roda.

## 019. Venda com lista própria, sem decks salvos

2026-12-29 · Aceita, a pedido do usuário

- **Contexto:** cerca de 98% das listas mudam de uma venda para outra, e todo pagamento é por Pix.
- **Decisão:** a venda tem nome de deck livre e a própria lista. Situações: orçamento, em montagem, concluído e entregue, com cancelamento em qualquer uma. Pix e custos valem na entrega; até lá, tudo é editável. Saem decks, forma de pagamento, taxas, envio e devolução. Substitui a 015 e o momento do congelamento da 010.
- **Alternativa:** manter decks como modelos opcionais. Descartada pelo custo de telas pouco usadas.
- **Consequência:** frete pago pelo negócio não reduz o lucro mostrado. Os mais vendidos são agrupados pelo nome escrito. A arte vem do nome ou, sem Pokémon nele, da lista.

## 018. Versões corrigidas forçadas em duas dependências

2026-12-28 · Aceita (baixo risco)

- **Contexto:** o Prisma 7.10.1 fixa `effect` e `mysql2` em versões com falha conhecida de severidade alta.
- **Decisão:** forçar as corrigidas com `overrides` no `package.json`.
- **Alternativa:** Prisma 8, ainda não aceito pelo Better Auth.
- **Consequência:** `npm audit` sem alertas. Remover os `overrides` quando o Prisma atualizar.

## 017. Header como cena, com clima trocável

2026-12-28 · Aceita

- **Contexto:** o usuário aprovou o estilo minimalista, mas pediu header mais bonita e mais Pokémon ao redor da página.
- **Decisão:** Pokémon colorido saindo da carta em uma paisagem; detalhes no menu, no fundo e no rodapé. Artes pela PokéAPI.
- **Alternativa:** só silhuetas (011). Discreta demais para o que o usuário quer.
- **Consequência:** segunda API externa, isolada e opcional; a área de dados continua limpa.

## 016. MySQL no lugar do PostgreSQL

2026-12-28 · Aceita, a pedido do usuário

- **Contexto:** o usuário prefere MySQL e já o tem pelo XAMPP, que na prática instala MariaDB 10.4.32.
- **Decisão:** usar essa instalação, com bancos e usuários próprios. Substitui a parte de banco da 003.
- **Alternativa:** PostgreSQL, que oferece regras de acesso por linha. Preterido pela familiaridade do usuário.
- **Consequência:** o isolamento entre negócios depende da aplicação, das chaves compostas e dos testes. Modo estrito é ligado na conexão.

## 015. Pagamento integral na confirmação

2026-12-28 · Substituída pela 019

- **Contexto:** o usuário recebe na hora e vai começar sem histórico.
- **Decisão:** confirmar a venda registra o pagamento. Sem parcelas, contas a receber ou importação de vendas antigas.
- **Alternativa:** controlar valores a receber. Descartada por não existir no negócio.
- **Consequência:** o indicador "A receber" da prévia sai do painel.

## 014. Painel ligado aos dados por último

2026-12-28 · **Proposta**

- **Contexto:** o usuário listou o painel antes de vendas, decks e cartas.
- **Decisão:** desenhar o painel na etapa 2 e ligá-lo aos dados na 5.
- **Alternativa:** seguir a ordem listada. Exigiria dados provisórios e retrabalho.
- **Consequência:** o painel só mostra números reais no fim do MVP.

## 013. Importador só aceita correspondência completa

2026-12-28 · **Proposta**, regra de não escolher em silêncio aceita

- **Contexto:** sigla e número errados podem apontar para outra carta existente.
- **Decisão:** aceitar sozinho apenas quando sigla, número e nome batem. O resto pede escolha.
- **Alternativa:** aproximar por nome. Descartada porque erra sem avisar.
- **Consequência:** mais confirmações manuais; equivalências conhecidas reduzem isso.

## 012. Catálogo local, filtrado por marca de regulação

2026-12-28 · **Proposta**, filtro por marca e idioma aceito

- **Contexto:** a rotação atual (H, I e J) tem 3.381 cartas, volume pequeno.
- **Decisão:** copiar só essas cartas e as energias básicas para o banco. Marcas ficam em tabela com data de início. Português vem do código `pt` da TCGdex.
- **Alternativa:** consultar a API a cada busca. Mais lenta e dependente de terceiros.
- **Consequência:** exige sincronização; cartas fora da rotação ficam inativas, não apagadas.

## 011. O Pokémon do deck dá o clima

2026-12-28 · Aceita, com header e detalhes revistos na 017

- **Contexto:** o usuário quer minimalismo sofisticado com presença sutil do universo Pokémon.
- **Decisão:** interface neutra, com silhueta e tom do deck em uma cena por tela.
- **Alternativa:** ilustrações espalhadas pela interface. Descartada por competir com os dados.
- **Consequência:** silhuetas dependem de artes de terceiros; revisar antes de abrir ao público.

## 010. Venda congela as cartas ao ser confirmada

2026-12-28 · Aceita; desde a 019, congela na entrega

- **Contexto:** a venda é sob encomenda; não há decks prontos como caso principal.
- **Decisão:** copiar cartas e custos para a venda na confirmação. Pagamento é separado do andamento.
- **Alternativa:** manter a montagem como entidade própria (006). Descartada por complexidade sem uso no MVP.
- **Consequência:** o indicador de decks prontos parados sai do MVP e pode voltar com o estoque.

## 009. Vários negócios com dados separados por coluna

2026-12-28 · Aceita e implementada

- **Contexto:** outras pessoas poderão usar a plataforma no futuro.
- **Decisão:** `business_id` obrigatório, chaves compostas, acesso só com contexto e testes de isolamento. A RLS prevista antes deixou de existir com a 016.
- **Alternativa:** um banco por negócio. Mais isolado, porém caro de operar e migrar.
- **Consequência:** toda tabela e consulta de negócio carrega o contexto.

## 008. Direção visual "mesa de trabalho"

2026-12-28 · Substituída pela 011: o usuário não aprovou

- **Contexto:** o usuário quer identidade própria, profissional, com o tema presente sem infantilizar.
- **Decisão:** azul e amarelo do verso da carta, régua de 60 como assinatura, conta do período no painel.
- **Alternativa:** tema padrão de biblioteca de componentes. Descartada por parecer genérica.
- **Consequência:** componentes base seguem os tokens de `docs/DESIGN.md`.

## 007. Uma conta, um negócio

2026-12-28 · Substituída pela 009

- **Contexto:** o sistema atende o negócio do usuário.
- **Decisão:** sem separação de dados por empresa e sem cadastro público.
- **Alternativa:** suportar vários negócios desde já. Aumenta a complexidade de toda consulta sem necessidade confirmada.
- **Consequência:** virar produto para terceiros exigirá migração em todas as tabelas. Confirmar antes da etapa 1.

## 006. Separar deck, montagem e venda

2026-12-28 · Substituída pela 010

- **Contexto:** vendas antigas precisam mostrar as cartas e os custos exatos.
- **Decisão:** a montagem congela uma cópia das cartas; a venda aponta para ela.
- **Alternativa:** venda apontar para o deck. Descartada porque editar o deck reescreveria o passado.
- **Consequência:** dados repetidos de propósito; permite calcular o valor parado e integrar o estoque.

## 005. Custo digitado em reais

2026-12-28 · Aceita

- **Contexto:** as fontes encontradas trazem preços em EUR e USD.
- **Decisão:** o custo é o que o usuário pagou. Preço externo, se houver, é só referência.
- **Alternativa:** converter preços estrangeiros. Descartada porque distorceria o lucro.
- **Consequência:** mais digitação; mitigar sugerindo o último custo usado na carta.

## 004. TCGdex como fonte de cartas

2026-12-28 · Aceita

- **Contexto:** a Pokémon TCG API sugerida foi descontinuada e encerra em 1º de março de 2027.
- **Decisão:** TCGdex, isolada por uma interface própria.
- **Alternativa:** Scrydex, a partir de US$ 29 por mês e sem português confirmado.
- **Consequência:** dependência de serviço sem garantia; cache e cópia local são obrigatórios.

## 003. Aplicação única em Next.js com PostgreSQL

2026-12-28 · Aceita

- **Contexto:** um usuário, vários módulos e necessidade de manutenção simples.
- **Decisão:** monólito modular em TypeScript, com Prisma e Better Auth.
- **Alternativa:** ASP.NET Core com frontend separado. Viável, com mais partes para manter.
- **Consequência:** limites entre módulos dependem de regra de lint e revisão.

## 002. Adiar ARCHITECTURE.md e DATABASE.md

2026-12-28 · Cumprida: os documentos foram criados na etapa de planejamento

- **Contexto:** não havia código, stack nem banco.
- **Decisão:** criar cada documento quando houver conteúdo real.
- **Alternativa:** criar modelos vazios. Descartada porque poderiam ser lidos como informação confirmada.
- **Consequência:** o `CLAUDE.md` define o momento de criar cada um.

## 001. Documentação no projeto como memória

2026-12-28 · Aceita, a pedido do usuário

- **Contexto:** o trabalho precisa continuar entre sessões sem depender da conversa.
- **Decisão:** regras no `CLAUDE.md` e estado em `docs/`, com o plano importado automaticamente.
- **Alternativa:** depender do histórico da conversa. Descartada porque ele não acompanha o projeto.
- **Consequência:** atualizar os documentos faz parte de concluir uma tarefa.
