import { auth } from "@/modules/identity/server/auth";

// O Better Auth também traz rotas de administração e de organizações. Só estas ficam acessíveis.
const allowedPaths = new Set(["/api/auth/sign-in/email", "/api/auth/sign-out"]);

export async function POST(request: Request) {
  if (!allowedPaths.has(new URL(request.url).pathname)) return new Response(null, { status: 404 });

  // Antes do Better Auth, que conta a tentativa no limite antes de conferir a origem:
  // sem isto, qualquer site aberto no navegador poderia travar o login.
  const origin = request.headers.get("origin");
  const context = await auth.$context;
  if (!origin || !context.isTrustedOrigin(origin)) return new Response(null, { status: 403 });

  const response = await auth.handler(request);
  if (!response.ok) return response;

  // O corpo de sucesso traz o token da sessão; ele deve existir só no cookie HttpOnly.
  const headers = new Headers(response.headers);
  headers.delete("content-type");
  headers.delete("content-length");
  return new Response(null, { status: response.status, headers });
}
