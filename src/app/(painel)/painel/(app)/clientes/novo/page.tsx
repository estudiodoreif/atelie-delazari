import type { Metadata } from "next";
import ClienteForm from "@/painel/telas/ClienteForm";
import { clienteVazio } from "@/painel/cliente";

export const metadata: Metadata = { title: "Novo cliente" };

export default function NovoClientePage() {
  return <ClienteForm inicial={clienteVazio} />;
}
