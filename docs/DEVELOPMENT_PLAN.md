# Plano de desenvolvimento

## Onde paramos

2026-12-28: planejamento concluído e **aguardando aprovação do usuário**. Não há código. Não implementar antes do aceite de stack, API, banco e visual (decisões 003 a 008).

**Próximo passo após o aceite:** etapa 1.

## Etapas

- [x] **0. Planejamento:** produto, arquitetura, banco, design e roadmap
- [ ] **1. Fundação**
  - Mover para `C:\dev\PokeWorld` e criar repositório Git próprio (exige autorização)
  - Projeto Next.js, lint, testes, banco, migrações, login, estrutura de navegação e componentes base
  - *Pronto quando:* entrar no sistema funciona e build, lint, tipos e testes passam
- [ ] **2. Cartas e decks**
  - Pesquisa na TCGdex com cache, cadastro manual de carta
  - Criar e editar deck, quantidades, custos, total e régua de 60
  - *Pronto quando:* um deck real de 60 cartas é montado e o custo confere, inclusive com a API fora do ar para decks salvos
- [ ] **3. Vendas: primeira entrega funcional**
  - Montagens, registro de venda, status, histórico e detalhe com as cartas exatas
  - Backup automático com restauração testada
  - *Pronto quando:* alterar o deck depois da venda não muda a venda, e o lucro confere com cálculo manual
- [ ] **4. Despesas e painel**
  - Despesas, conta do período, evolução mensal, mais vendidos, filtros
  - *Pronto quando:* todo indicador confere com uma base de exemplo calculada à mão
- [ ] **5. Construtor avançado**
  - Regras por formato configuráveis, categorias, importar e exportar lista, imagem da lista
  - Antes: confirmar no livro oficial de regras os limites especiais (ACE SPEC, Radiante)
- [ ] **6. Estoque:** movimentações, custo de aquisição, disponibilidade para montagem
- [ ] **7. Evoluções a decidir:** preços de referência, cartas avulsas, clientes, tema escuro

Publicação na internet entra após a etapa 3 ou antes, conforme a resposta do usuário.

## Bloqueios e riscos

- **Git:** comandos nesta pasta atingem o repositório de outro projeto. Nada deve ser versionado antes da etapa 1.
- **OneDrive:** pode travar arquivos e ficar lento com dependências; o caminho tem espaços e acento.
- **TCGdex:** gratuita e sem garantia. Mitigação: porta isolada, cache e cópia local das cartas usadas.
- **Versões:** Prisma 8 e TypeScript 7 ainda são incompatíveis com partes da stack. Não atualizar sem conferir.
- **PostgreSQL local:** a criação do banco exigirá a senha do usuário, digitada por ele.
