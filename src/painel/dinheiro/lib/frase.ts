/**
 * Leitor de frases, sem IA (item 3.2; docs/plano-futuro-ia.md, passo 1). Puro: não acessa o banco nem lê o
 * relógio. Recebe hoje, os cartões e os clientes PJ como parâmetros e devolve o que entendeu de uma frase como
 * "mercado 87,50 c6 ontem" ou "notebook 4000 10x nubank". O que não entender fica de fora, para a tela pedir.
 * Uma frase vira um lançamento: com dois valores, ele avisa em vez de tentar separar.
 */

export type ContextoFrase = {
  /** Hoje em São Paulo, "AAAA-MM-DD". */
  hoje: string;
  cartoes: { id: string; nome: string }[];
  /** Clientes de recebimentos PJ já usados: citar um deles faz a frase virar recebimento PJ. */
  clientesPJ?: string[];
};

export type FraseLida = {
  tipo: "despesa" | "receita" | "pj";
  /** Só em receita: "salario" se a frase fala de salário. */
  tipoReceita?: "salario" | "outras";
  descricao?: string;
  /** Em centavos. Com parcelas, é o total ("4000 10x") ou o valor de cada uma ("10x de 400"). */
  valor?: number;
  parcelas?: number;
  valorEhParcela?: boolean;
  /** "debito" ou o id do cartão citado; ausente se a frase não diz. */
  forma?: string;
  /** "AAAA-MM-DD"; sem data na frase, vale hoje. */
  data: string;
  dataDaFrase: boolean;
  estorno: boolean;
  /** Mais de um valor na frase: provavelmente duas compras. */
  duasCompras: boolean;
};

const CONECTORES = new Set(["no", "na", "nos", "nas", "do", "da", "dos", "das", "de", "em", "com", "pelo", "pela", "e", "o", "a", "os", "as", "por", "pra", "para", "pro", "cartao", "via"]);
const DIAS_DA_SEMANA = ["domingo", "segunda", "terca", "quarta", "quinta", "sexta", "sabado"];
const MESES = ["janeiro", "fevereiro", "marco", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const MESES_CURTOS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
/** "em dez", "pra nov": a abreviação só vale depois destas palavras ("mar" e "set" também são palavras comuns). */
const ANTES_DO_MES = new Set(["em", "pra", "para", "no"]);
const DEBITO = new Set(["debito", "pix", "dinheiro"]);
const RECEITA = new Set(["recebi", "entrou", "salario"]);
const PJ = new Set(["freela", "freelance", "pj"]);

export function semAcento(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
}

type Token = { bruto: string; norma: string; usado: boolean };

/** "87,50", "87.50", "1.234,56", "1234", "R$ 23" → centavos. Datas e "10x" não são dinheiro. */
export function lerValor(texto: string): number | undefined {
  const t = texto.replace(/^r\$/i, "").trim();
  let m = /^(\d{1,3}(?:\.\d{3})+)(?:,(\d{1,2}))?$/.exec(t);
  if (m) return Number(m[1].replace(/\./g, "")) * 100 + centavosDe(m[2]);
  m = /^(\d+)(?:[,.](\d{1,2}))?$/.exec(t);
  if (m) return Number(m[1]) * 100 + centavosDe(m[2]);
  return undefined;
}

function centavosDe(parte?: string): number {
  if (!parte) return 0;
  return parte.length === 1 ? Number(parte) * 10 : Number(parte);
}

/** Datas em UTC, só para contar dias (a data de São Paulo já vem pronta em `hoje`). */
function somarDias(data: string, dias: number): string {
  const d = new Date(`${data}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

/**
 * Um mês citado pelo nome ("em dezembro"): o mês atual fica com a data de hoje; os seguintes, no dia 1; um mês que
 * já passou neste ano vai para o ano que vem (quem cita um mês pelo nome está planejando).
 */
function dataDoMes(mes: number, hoje: string): string {
  const [ano, atual] = hoje.split("-").map(Number);
  if (mes === atual) return hoje;
  return `${mes > atual ? ano : ano + 1}-${String(mes).padStart(2, "0")}-01`;
}

function diaDaSemana(data: string): number {
  return new Date(`${data}T12:00:00Z`).getUTCDay();
}

export function lerFrase(frase: string, ctx: ContextoFrase): FraseLida {
  const tokens: Token[] = frase
    .trim()
    .replace(/\s+/g, " ")
    // "R$ 23" vira um token só; "10 x" também.
    .replace(/r\$\s+(?=\d)/gi, "R$")
    .split(" ")
    .filter(Boolean)
    // Pontuação no fim da palavra ("ontem,", "87.") não conta.
    .map((bruto) => ({ bruto: bruto.replace(/[.,;:!?]+$/, ""), norma: semAcento(bruto).replace(/[.,;:!?]+$/, ""), usado: false }))
    .filter((t) => t.norma);

  // Marca um token como entendido e, junto, os conectores logo antes dele ("no c6", "em 10x").
  const usar = (i: number) => {
    tokens[i].usado = true;
    for (let j = i - 1; j >= 0 && !tokens[j].usado && CONECTORES.has(tokens[j].norma); j--) tokens[j].usado = true;
  };

  const lida: FraseLida = { tipo: "despesa", data: ctx.hoje, dataDaFrase: false, estorno: false, duasCompras: false };

  // Parcelas: "10x", "10 x", "10 vezes", "em 10x"; "10x de 400" é o valor da parcela.
  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i].usado) continue;
    let n: number | undefined;
    let fim = i;
    const junto = /^(\d{1,2})x$/.exec(tokens[i].norma);
    if (junto) n = Number(junto[1]);
    else if (/^\d{1,2}$/.test(tokens[i].norma) && ["x", "vezes", "vez"].includes(tokens[i + 1]?.norma ?? "")) {
      n = Number(tokens[i].norma);
      fim = i + 1;
    }
    if (!n || n < 2 || n > 72) continue;
    lida.parcelas = n;
    for (let k = i; k <= fim; k++) usar(k);
    if (tokens[fim + 1]?.norma === "de" && tokens[fim + 2] && lerValor(tokens[fim + 2].norma) !== undefined) {
      lida.valor = lerValor(tokens[fim + 2].norma);
      lida.valorEhParcela = true;
      usar(fim + 1);
      usar(fim + 2);
    }
    break;
  }

  // Data: hoje, ontem, anteontem, dia da semana (o mais recente, contando hoje), "dia 12" (o mais recente), "12/10" e um
  // mês pelo nome ("em dezembro", o próximo).
  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i].usado) continue;
    const t = tokens[i].norma.replace(/-feira$/, "");
    let data: string | undefined;
    if (t === "hoje") data = ctx.hoje;
    else if (t === "ontem") data = somarDias(ctx.hoje, -1);
    else if (t === "anteontem") data = somarDias(ctx.hoje, -2);
    else if (DIAS_DA_SEMANA.includes(t)) {
      const voltar = (diaDaSemana(ctx.hoje) - DIAS_DA_SEMANA.indexOf(t) + 7) % 7;
      data = somarDias(ctx.hoje, -voltar);
      if (tokens[i + 1]?.norma === "feira") usar(i + 1);
    } else if (t === "dia" && /^\d{1,2}$/.test(tokens[i + 1]?.norma ?? "")) {
      const dia = Number(tokens[i + 1].norma);
      if (dia >= 1 && dia <= 31) {
        const [ano, mes] = ctx.hoje.split("-").map(Number);
        const desteMes = `${ano}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
        const anterior = mes === 1 ? `${ano - 1}-12` : `${ano}-${String(mes - 1).padStart(2, "0")}`;
        data = desteMes <= ctx.hoje ? desteMes : `${anterior}-${String(dia).padStart(2, "0")}`;
        usar(i + 1);
      }
    } else if (MESES.includes(t) || (MESES_CURTOS.includes(t) && ANTES_DO_MES.has(tokens[i - 1]?.norma ?? ""))) {
      data = dataDoMes((MESES.includes(t) ? MESES.indexOf(t) : MESES_CURTOS.indexOf(t)) + 1, ctx.hoje);
    } else {
      const m = /^(\d{1,2})\/(\d{1,2})(?:\/(\d{2}|\d{4}))?$/.exec(t);
      if (m && Number(m[1]) <= 31 && Number(m[2]) >= 1 && Number(m[2]) <= 12) {
        const ano = m[3] ? (m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3])) : Number(ctx.hoje.slice(0, 4));
        data = `${ano}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
      }
    }
    if (data) {
      lida.data = data;
      lida.dataDaFrase = true;
      usar(i);
      break;
    }
  }

  // Forma: nome de um cartão cadastrado (sem diferenciar acento nem maiúscula) ou débito, pix e dinheiro.
  const cartoes = [...ctx.cartoes].sort((a, b) => b.nome.length - a.nome.length);
  achou: for (const cartao of cartoes) {
    const partes = semAcento(cartao.nome).split(/\s+/).filter(Boolean);
    for (let i = 0; i + partes.length <= tokens.length; i++) {
      if (partes.every((p, k) => !tokens[i + k].usado && tokens[i + k].norma === p)) {
        lida.forma = cartao.id;
        for (let k = 0; k < partes.length; k++) usar(i + k);
        break achou;
      }
    }
  }
  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i].usado || !DEBITO.has(tokens[i].norma)) continue;
    if (!lida.forma) lida.forma = "debito";
    usar(i);
  }

  // Tipo: estorno; receita ("recebi", "entrou", "salário"); recebimento PJ ("freela", "pj" ou um cliente conhecido).
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.usado) continue;
    if (t.norma === "estorno") {
      lida.estorno = true;
      usar(i);
    } else if (RECEITA.has(t.norma)) {
      if (lida.tipo === "despesa") lida.tipo = "receita";
      if (t.norma === "salario") lida.tipoReceita = "salario";
      else usar(i);
    } else if (PJ.has(t.norma)) {
      lida.tipo = "pj";
      usar(i);
    }
  }
  if (lida.tipo !== "pj" && ctx.clientesPJ?.length) {
    const resto = semAcento(tokens.filter((t) => !t.usado).map((t) => t.bruto).join(" "));
    if (ctx.clientesPJ.some((c) => semAcento(c).length >= 3 && resto.includes(semAcento(c)))) lida.tipo = "pj";
  }
  if (lida.tipo === "receita" && !lida.tipoReceita) lida.tipoReceita = "outras";

  // Valor: o primeiro número que sobrar. Mais de um, e a frase tem duas compras.
  const valores: number[] = [];
  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i].usado) continue;
    const v = lerValor(tokens[i].norma);
    if (v === undefined) continue;
    valores.push(v);
    usar(i);
  }
  if (lida.valor === undefined && valores.length) lida.valor = valores[0];
  lida.duasCompras = valores.length > (lida.valorEhParcela ? 0 : 1);

  // Descrição: o que sobrou, sem conectores nas pontas, com inicial maiúscula.
  const sobra = tokens.filter((t) => !t.usado).map((t) => t.bruto);
  while (sobra.length && CONECTORES.has(semAcento(sobra[0]))) sobra.shift();
  while (sobra.length && CONECTORES.has(semAcento(sobra.at(-1)!))) sobra.pop();
  const descricao = sobra.join(" ").trim();
  if (descricao) lida.descricao = descricao.charAt(0).toLocaleUpperCase("pt-BR") + descricao.slice(1);
  else if (lida.tipoReceita === "salario") lida.descricao = "Salário";

  return lida;
}
