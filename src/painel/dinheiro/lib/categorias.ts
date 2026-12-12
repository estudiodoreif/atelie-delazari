/**
 * Categorias (M9). A cor segue a categoria (posição fixa na paleta), nunca a ordem no gráfico.
 * Paleta categórica validada com o validador do guia de visualização (8 posições; 3 abaixo de 3:1
 * no branco, por isso os gráficos sempre levam legenda com nome e valor).
 */
export const PALETA_CATEGORIAS = ["#2a78d6", "#eb6834", "#1baf7a", "#eda100", "#e87ba4", "#008300", "#4a3aa7", "#e34948"] as const;
export const COR_SEM_CATEGORIA = "#aeaeb2";

/**
 * As categorias com que as Finanças começam. Do Delazari (12/12/2026): as da casa e as do ateliê, com as cores
 * repartidas entre os dois lados (a madeira no laranja).
 */
export const CATEGORIAS_PADRAO: { nome: string; cor: number | null; lado: "casa" | "atelie" }[] = [
  { nome: "Mercado", cor: 1, lado: "casa" },
  { nome: "Alimentação fora", cor: null, lado: "casa" },
  { nome: "Transporte", cor: 3, lado: "casa" },
  { nome: "Casa e contas", cor: 4, lado: "casa" },
  { nome: "Saúde", cor: 5, lado: "casa" },
  { nome: "Pets", cor: null, lado: "casa" },
  { nome: "Assinaturas", cor: null, lado: "casa" },
  { nome: "Compras e lazer", cor: 8, lado: "casa" },
  { nome: "Impostos e taxas", cor: null, lado: "casa" },
  { nome: "Educação", cor: null, lado: "casa" },
  { nome: "Investimento", cor: null, lado: "casa" },
  { nome: "Outros", cor: null, lado: "casa" },
  { nome: "Madeira e material", cor: 2, lado: "atelie" },
  { nome: "Ferramentas e manutenção", cor: 7, lado: "atelie" },
  { nome: "Frete e embalagem", cor: 6, lado: "atelie" },
  { nome: "Impostos do ateliê", cor: null, lado: "atelie" },
  { nome: "Divulgação", cor: null, lado: "atelie" },
];

/** "Investimento" não é gasto ("pague-se primeiro"): fica fora do gráfico de gastos. */
export const CATEGORIAS_FORA_DOS_GASTOS = new Set(["Investimento"]);

export function corDaCategoria(cor: number | null | undefined): string {
  return cor && cor >= 1 && cor <= PALETA_CATEGORIAS.length ? PALETA_CATEGORIAS[cor - 1] : COR_SEM_CATEGORIA;
}

export function normalizarDescricao(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/\s*\(.*?\)\s*/g, " ")
    .replace(/[^A-Z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Sugestão por palavra-chave quando a descrição nunca foi usada antes. Sem acerto, fica sem sugestão. */
const REGRAS: [RegExp, string][] = [
  [/\b(MERCADO|SUPERMERC|ATACAD|ASSAI|CARREFOUR|ANGELONI|GIASSI|HORTIFRUT|PADARIA|ACOUGUE)\b/, "Mercado"],
  [/\b(SUSHI|BURGER|PIZZA|POKE|ELPOKE|IFOOD|RESTAURANTE|LANCHE|CAFE|BAR|OUTBACK|MCDONALDS|BK)\b/, "Alimentação fora"],
  [/\b(POSTO|GASOLINA|COMBUSTIVEL|UBER|99|CLICKBUS|ONIBUS|ESTACIONAMENTO|PEDAGIO|MECAN|BORRACHARIA|AUTOSOM|CARRO|IPVA|OFICINA)\b/, "Transporte"],
  [/\b(LUZ|ENERGIA|CELESC|AGUA|SAMAE|INTERNET|VIVO|CLARO|TIM|GAS|ALUGUEL|CONDOMINIO|IPTU|IMOBILIARIA)\b/, "Casa e contas"],
  // Pets antes de Saúde: "Clínica veterinária" é pet.
  [/\b(PET|PETLOVE|PETSHOP|PETZ|COBASI|LAMBEPET|RACAO|VETERINAR|VET|VACINA)/, "Pets"],
  [/\b(FARMACIA|DROGARIA|MEDIC|CLINICA|HOSPITAL|EXAME|DENTISTA|PLANO DE SAUDE|UNIMED)\b/, "Saúde"],
  [/\b(SPOTIFY|NETFLIX|YOUTUBE|GOOGLE|ICLOUD|APPLE|CLAUDE|CHATGPT|OPENAI|HOSTGATOR|WIX|ADOBE|FIGMA|DISNEY|MAX|PRIME|ACAD|ACADEMIA|SMARTFIT)/, "Assinaturas"],
  [/\b(SHOPEE|MERC LIVRE|MERCADO LIVRE|AMAZON|MAGALU|SHEIN|ALIEXPRESS|TECIDO|LOJA|CINEMA|INGRESSO)\b/, "Compras e lazer"],
  [/\b(DAS|MEI|IOF|TARIFA|IMPOSTO|DARF|ANUIDADE|SEGURO|APPU)\b/, "Impostos e taxas"],
  [/\b(CURSO|ESCOLA|FACULDADE|LIVRO|UDEMY|ALURA)\b/, "Educação"],
  [/\b(INVEST|APORTE|TESOURO|CDB|POUPANCA)\b/, "Investimento"],
];

export function sugerirCategoriaPorRegra(descricao: string): string | undefined {
  const d = normalizarDescricao(descricao);
  if (d === "MERCADO LIVRE" || d.startsWith("MERC LIVRE")) return "Compras e lazer";
  return REGRAS.find(([regra]) => regra.test(d))?.[1];
}
