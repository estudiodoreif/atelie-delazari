// Formatos do painel: dinheiro (sempre em centavos no banco), datas e a busca sem acento.

const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2 });

/** 7990 → "R$ 79,90". */
export const reais = (centavos: number | null | undefined) => (centavos == null ? "" : BRL.format(centavos / 100));

/** "79,90" ou "79.90" ou "R$ 1.289,90" → 7990 (ou null se vazio ou ilegível). */
export function paraCentavos(texto: string): number | null {
  const limpo = texto.replace(/[^\d,.-]/g, "");
  if (!limpo) return null;
  const normal = limpo.includes(",") ? limpo.replace(/\./g, "").replace(",", ".") : limpo;
  const valor = Number(normal);
  return Number.isFinite(valor) ? Math.round(valor * 100) : null;
}

/** 7990 → "79,90", para um campo de texto. */
export const centavosParaCampo = (centavos: number | null | undefined) =>
  centavos == null ? "" : (centavos / 100).toFixed(2).replace(".", ",");

/** A data de hoje, "AAAA-MM-DD", no fuso do Brasil. */
export const hoje = () => new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });

export function somarDias(dia: string, dias: number) {
  const d = new Date(`${dia}T12:00:00`);
  d.setDate(d.getDate() + dias);
  return d.toISOString().slice(0, 10);
}

/** "2026-12-15T…" → "2026-12-15". */
export const soDia = (valor: string | null | undefined) => (valor ? valor.slice(0, 10) : null);

/** "15 dez", ou "15 dez 2027" fora do ano corrente. */
export function diaCurto(dia: string | null | undefined) {
  if (!dia) return "";
  const d = new Date(`${dia.slice(0, 10)}T12:00:00`);
  const mesmoAno = d.getFullYear() === new Date().getFullYear();
  return d.toLocaleDateString("pt-BR", { day: "numeric", month: "short", ...(mesmoAno ? {} : { year: "numeric" }) }).replace(".", "");
}

export const atrasado = (dia: string | null | undefined) => Boolean(dia && dia.slice(0, 10) < hoje());

const semAcento = (texto: string) =>
  texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

/** Todas as palavras da busca aparecem em algum dos textos (sem acento, sem caixa). */
export function confere(busca: string, ...textos: (string | null | undefined)[]) {
  const palavras = semAcento(busca).split(/\s+/).filter(Boolean);
  if (!palavras.length) return true;
  const palheiro = semAcento(textos.filter(Boolean).join(" "));
  return palavras.every((p) => palheiro.includes(p));
}

/** "(47) 99186-9689" → "5547991869689", para o wa.me. */
export function whatsappDe(numero: string | null | undefined) {
  const digitos = (numero ?? "").replace(/\D/g, "");
  if (!digitos) return null;
  return digitos.startsWith("55") && digitos.length > 11 ? digitos : `55${digitos}`;
}

/** O link que abre a conversa com o número no WhatsApp, ou nada sem número. */
export function linkWhatsapp(numero: string | null | undefined) {
  const digitos = whatsappDe(numero);
  return digitos ? `https://wa.me/${digitos}` : null;
}

/** "agora", "há 5 min", "há 3 h", "ontem", "há 4 dias", ou o dia (as notas). */
export function relativeTime(iso: string, now = Date.now()) {
  const minutes = Math.round(Math.max(0, now - Date.parse(iso)) / 6e4);
  if (minutes < 1) return "agora";
  if (minutes < 60) return `há ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `há ${hours} h`;
  const dia = (d: Date | number) => new Date(d).toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
  const days = Math.round((Date.parse(dia(now)) - Date.parse(dia(Date.parse(iso)))) / 864e5);
  if (days <= 1) return "ontem";
  if (days < 7) return `há ${days} dias`;
  return diaCurto(dia(Date.parse(iso)));
}
