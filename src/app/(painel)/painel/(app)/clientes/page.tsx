import type { Metadata } from "next";
import ClientesTela from "@/painel/telas/ClientesTela";
import { getClientes } from "@/painel/dados";

export const metadata: Metadata = { title: "Clientes" };

export default async function ClientesPage() {
  return <ClientesTela clientes={await getClientes()} />;
}
