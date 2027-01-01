import { monthName } from "@/modules/dashboard/domain/results";
import { businessDay } from "@/shared/date";

/** Conta fictícia, existente só no banco de testes. */
export const testAdmin = {
  name: "Ana",
  email: "ana@teste.local",
  password: "senha-de-teste-123",
  businessName: "Loja de Teste",
};

/** Um negócio por teste que grava: rodam ao mesmo tempo sem mudar os dados uns dos outros. "leitura" serve aos que só olham. */
export const shops = [
  "leitura",
  "cartas",
  "nova-venda",
  "entrega",
  "duas-abas",
  "lixeira",
  "estoque",
  "cartas-livres",
  "janela-da-carta",
  "compras",
  "compras-falha",
  "montagem",
  "montagem-falha",
  "insignias",
  "insignias-calma",
  "parceiro",
  "parceiro-evolui",
  "parceiro-insignia",
  "parceiro-imagem",
  "antigas",
  "vazia",
] as const;
export type Shop = (typeof shops)[number];
/** "sem-negocio": a pessoa entrou, mas não participa do negócio da sessão. */
export const sessionFile = (shop: Shop | "sem-negocio") => `test-results/sessions/${shop}.json`;

export const dashboardTitle = `Resultado de ${monthName(businessDay().slice(0, 7))}`;
