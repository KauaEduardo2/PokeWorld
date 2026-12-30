import { emptyDraft, parseDraft, type Draft } from "../domain/builder";

/** Por negócio: quem entrar na mesma aba depois de a sessão expirar não vê o deck de outro. */
const keyOf = (businessId: string) => `deck-builder:${businessId}`;

/** O rascunho dura enquanto a aba existir; sair do sistema o apaga. */
export const readDraft = (businessId: string): Draft => {
  try {
    return parseDraft(window.sessionStorage.getItem(keyOf(businessId))) ?? emptyDraft;
  } catch (error) {
    console.error(error); // navegador que bloqueia o armazenamento: a página funciona, só não guarda
    return emptyDraft;
  }
};

export function keepDraft(businessId: string, draft: Draft) {
  try {
    window.sessionStorage.setItem(keyOf(businessId), JSON.stringify(draft));
  } catch (error) {
    console.error(error);
  }
}
