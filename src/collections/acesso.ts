import type { Access, FieldAccess } from "payload";

// Quem pode o quê. Sem regra própria, o Payload só deixa um usuário logado ler ou escrever: é o caso de
// pedidos, clientes e caixa, que nunca chegam à API pública.

/** Leitura pública só do que está no ar; logado, tudo (o painel também lista rascunhos). */
export const publicoSeAtivo =
  (campo: string): Access =>
  ({ req }) =>
    req.user ? true : { [campo]: { equals: true } };

export const logado: Access = ({ req }) => Boolean(req.user);

/** Só o estúdio (o Gustavo): usuários e o /admin. */
export const estudio: Access = ({ req }) => (req.user as { papel?: string } | null)?.papel === "estudio";
export const campoDoEstudio: FieldAccess = ({ req }) => (req.user as { papel?: string } | null)?.papel === "estudio";
