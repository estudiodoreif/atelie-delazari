import "server-only";

// Planej keeps a usage log (no values) for its product decisions. The studio has one user and no such log:
// the calls stay, so the actions read as in Planej, and do nothing.

export type TipoEvento = string;
export type DetalheEvento = string;

export function registrarEvento(...evento: [usuarioId: string, tipo: TipoEvento, detalhe?: DetalheEvento]) {
  void evento;
}

export async function aparelho(): Promise<DetalheEvento> {
  return "computador";
}
