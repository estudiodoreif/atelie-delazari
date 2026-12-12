"use client";

import { useEffect } from "react";
import { marcarLicao } from "./acoes";

/** Abriu a lição, contou como lida (uma vez por visita). */
export default function MarcarLida({ id }: { id: string }) {
  useEffect(() => {
    marcarLicao(id).catch(() => undefined);
  }, [id]);
  return null;
}
