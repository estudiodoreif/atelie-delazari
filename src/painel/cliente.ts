import type { ClienteLinha } from "@/painel/types";

/** Um cliente em branco, para o formulário de novo cliente. */
export const clienteVazio: ClienteLinha = { id: 0, nome: "", whatsapp: "", email: "", cidade: "", uf: "", origem: "whatsapp", notas: "", ativo: true, pedidos: 0, gasto: 0 };
