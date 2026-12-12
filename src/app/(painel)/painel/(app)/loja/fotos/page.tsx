import type { Metadata } from "next";
import { requireUser } from "@/painel/auth";
import TratarFotosTela from "@/painel/telas/TratarFotosTela";

export const metadata: Metadata = { title: "Tratar fotos" };

export default async function TratarFotosPage() {
  await requireUser();
  return <TratarFotosTela />;
}
