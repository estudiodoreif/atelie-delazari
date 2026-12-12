/**
 * O tratamento das fotos das peças (12/12/2026), todo no navegador: nada sai do aparelho até a pessoa salvar.
 * O padrão do site é o das fotos que já estão lá: a peça recortada, fundo transparente, justa nas bordas, com o
 * lado maior em 900 px, em WebP.
 */

export const LADO_MAIOR = 900;
/** A foto de origem é reduzida para isto antes de tudo: o celular manda 4000 px, o recorte não precisa. */
const ORIGEM_MAX = 2000;

export type Ajustes = {
  /** -100 a 100 */
  luz: number;
  contraste: number;
  cor: number;
  /** Mais quente (laranja) ou mais fria (azul). */
  temperatura: number;
  /** Graus, fino (-15 a 15), somado ao giro de 90 em 90. */
  angulo: number;
  quartos: 0 | 1 | 2 | 3;
};

export const AJUSTES_NEUTROS: Ajustes = { luz: 0, contraste: 0, cor: 0, temperatura: 0, angulo: 0, quartos: 0 };

export function novaTela(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

/** Abre um arquivo ou endereço como imagem (crossOrigin para o Blob da Vercel deixar ler os pixels). */
export function carregarImagem(origem: File | string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Não deu para abrir essa imagem."));
    img.src = typeof origem === "string" ? origem : URL.createObjectURL(origem);
  });
}

/** A imagem numa tela, no máximo ORIGEM_MAX no lado maior. */
export function telaDaImagem(img: HTMLImageElement | HTMLCanvasElement) {
  const w = "naturalWidth" in img ? img.naturalWidth : img.width;
  const h = "naturalHeight" in img ? img.naturalHeight : img.height;
  const escala = Math.min(1, ORIGEM_MAX / Math.max(w, h));
  const c = novaTela(w * escala, h * escala);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return c;
}

/** Gira (de 90 em 90, mais o ângulo fino) numa tela do tamanho certo, sem cortar os cantos. */
function girar(origem: HTMLCanvasElement, quartos: number, angulo: number) {
  const rad = ((quartos * 90 + angulo) * Math.PI) / 180;
  const cos = Math.abs(Math.cos(rad));
  const sin = Math.abs(Math.sin(rad));
  const w = origem.width * cos + origem.height * sin;
  const h = origem.width * sin + origem.height * cos;
  const c = novaTela(w, h);
  const ctx = c.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.translate(c.width / 2, c.height / 2);
  ctx.rotate(rad);
  ctx.drawImage(origem, -origem.width / 2, -origem.height / 2);
  return c;
}

/** Luz, contraste, cor e temperatura, pixel a pixel (o filter do canvas não existe em todo navegador). */
function ajustarCores(c: HTMLCanvasElement, a: Ajustes) {
  if (!a.luz && !a.contraste && !a.cor && !a.temperatura) return;
  const ctx = c.getContext("2d")!;
  const dados = ctx.getImageData(0, 0, c.width, c.height);
  const px = dados.data;
  const luz = a.luz * 1.1;
  const k = (259 * (a.contraste * 1.28 + 255)) / (255 * (259 - a.contraste * 1.28));
  const sat = 1 + a.cor / 100;
  const quente = a.temperatura * 0.35;
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] === 0) continue;
    let r = px[i] + luz + quente;
    let g = px[i + 1] + luz;
    let b = px[i + 2] + luz - quente;
    r = k * (r - 128) + 128;
    g = k * (g - 128) + 128;
    b = k * (b - 128) + 128;
    const cinza = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    px[i] = cinza + (r - cinza) * sat;
    px[i + 1] = cinza + (g - cinza) * sat;
    px[i + 2] = cinza + (b - cinza) * sat;
  }
  ctx.putImageData(dados, 0, 0);
}

/** Corta as bordas vazias (transparentes) para a peça ficar justa, como as outras do site. */
function aparar(c: HTMLCanvasElement) {
  const ctx = c.getContext("2d")!;
  const { data, width, height } = ctx.getImageData(0, 0, c.width, c.height);
  let x0 = width;
  let y0 = height;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > 10) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < 0) return c;
  const saida = novaTela(x1 - x0 + 1, y1 - y0 + 1);
  saida.getContext("2d")!.drawImage(c, x0, y0, saida.width, saida.height, 0, 0, saida.width, saida.height);
  return saida;
}

/** Reduz para o lado maior do site (nunca aumenta). */
function noTamanho(c: HTMLCanvasElement, lado = LADO_MAIOR) {
  const escala = Math.min(1, lado / Math.max(c.width, c.height));
  if (escala === 1) return c;
  const saida = novaTela(c.width * escala, c.height * escala);
  const ctx = saida.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(c, 0, 0, saida.width, saida.height);
  return saida;
}

/** Tudo junto: a foto (já recortada ou não), girada, ajustada, aparada e no tamanho do site. */
export function montar(base: HTMLCanvasElement, a: Ajustes, { recortada, lado = LADO_MAIOR }: { recortada: boolean; lado?: number }) {
  let c = girar(base, a.quartos, a.angulo);
  ajustarCores(c, a);
  if (recortada) c = aparar(c);
  return noTamanho(c, lado);
}

/** O arquivo para enviar: WebP com transparência; onde o navegador não gera WebP (Safari), PNG. */
export async function paraArquivo(c: HTMLCanvasElement, nome: string, { transparente = true }: { transparente?: boolean } = {}): Promise<File> {
  // Com o fundo, JPG (abre em qualquer lugar e é leve); sem o fundo, WebP ou PNG, que guardam a transparência.
  const blob = transparente ? await new Promise<Blob | null>((r) => c.toBlob(r, "image/webp", 0.9)) : await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.92));
  const final = blob && (blob.type === "image/webp" || blob.type === "image/jpeg") ? blob : await new Promise<Blob | null>((r) => c.toBlob(r, "image/png"));
  if (!final) throw new Error("Não deu para gerar a imagem.");
  const ext = final.type === "image/webp" ? "webp" : final.type === "image/jpeg" ? "jpg" : "png";
  const base = nome.replace(/\.[a-z0-9]+$/i, "").replace(/[^a-z0-9-]+/gi, "-").replace(/^-|-$/g, "").toLowerCase() || "peca";
  return new File([final], `${base}-tratada.${ext}`, { type: final.type });
}
