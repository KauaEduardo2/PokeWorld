import { z } from "zod";

export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_LENGTH = 128;

export const firstAccessSchema = z.object({
  name: z.string().trim().min(1, "Informe seu nome.").max(100, "Nome longo demais."),
  email: z.string().trim().toLowerCase().max(191, "E-mail longo demais.").pipe(z.email("E-mail inválido.")),
  password: z
    .string()
    .min(PASSWORD_MIN_LENGTH, `A senha precisa de pelo menos ${PASSWORD_MIN_LENGTH} caracteres.`)
    .max(PASSWORD_MAX_LENGTH, `A senha pode ter no máximo ${PASSWORD_MAX_LENGTH} caracteres.`),
  businessName: z.string().trim().min(1, "Informe o nome do negócio.").max(100, "Nome longo demais."),
});

export type FirstAccess = z.input<typeof firstAccessSchema>;
