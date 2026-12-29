# Decisões

Mais recente primeiro. Não apague decisões antigas: marque como substituída e aponte para a nova.

Formato: contexto, decisão, alternativas e consequências.

## 008. Direção visual "mesa de trabalho"

2026-12-28 · **Proposta**

- **Contexto:** o usuário quer identidade própria, profissional, com o tema presente sem infantilizar.
- **Decisão:** azul e amarelo do verso da carta, régua de 60 como assinatura, conta do período no painel.
- **Alternativa:** tema padrão de biblioteca de componentes. Descartada por parecer genérica.
- **Consequência:** componentes base seguem os tokens de `docs/DESIGN.md`.

## 007. Uma conta, um negócio

2026-12-28 · **Proposta**

- **Contexto:** o sistema atende o negócio do usuário.
- **Decisão:** sem separação de dados por empresa e sem cadastro público.
- **Alternativa:** suportar vários negócios desde já. Aumenta a complexidade de toda consulta sem necessidade confirmada.
- **Consequência:** virar produto para terceiros exigirá migração em todas as tabelas. Confirmar antes da etapa 1.

## 006. Separar deck, montagem e venda

2026-12-28 · **Proposta**

- **Contexto:** vendas antigas precisam mostrar as cartas e os custos exatos.
- **Decisão:** a montagem congela uma cópia das cartas; a venda aponta para ela.
- **Alternativa:** venda apontar para o deck. Descartada porque editar o deck reescreveria o passado.
- **Consequência:** dados repetidos de propósito; permite calcular o valor parado e integrar o estoque.

## 005. Custo digitado em reais

2026-12-28 · **Proposta**

- **Contexto:** as fontes encontradas trazem preços em EUR e USD.
- **Decisão:** o custo é o que o usuário pagou. Preço externo, se houver, é só referência.
- **Alternativa:** converter preços estrangeiros. Descartada porque distorceria o lucro.
- **Consequência:** mais digitação; mitigar sugerindo o último custo usado na carta.

## 004. TCGdex como fonte de cartas

2026-12-28 · **Proposta**

- **Contexto:** a Pokémon TCG API sugerida foi descontinuada e encerra em 1º de março de 2027.
- **Decisão:** TCGdex, isolada por uma interface própria.
- **Alternativa:** Scrydex, a partir de US$ 29 por mês e sem português confirmado.
- **Consequência:** dependência de serviço sem garantia; cache e cópia local são obrigatórios.

## 003. Aplicação única em Next.js com PostgreSQL

2026-12-28 · **Proposta**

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
