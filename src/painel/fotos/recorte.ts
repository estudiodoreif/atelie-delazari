import { novaTela } from "./tratar";

/**
 * Tirar o fundo (12/12/2026): o ormbg (licença Apache-2.0, arquitetura ISNet) rodando no navegador pelo
 * Transformers.js (Apache-2.0). A foto não sai do aparelho. Na primeira vez o navegador baixa o modelo (uns 44 MB)
 * do Hugging Face e guarda; nas próximas, é na hora.
 *
 * Testados e descartados: o @imgly/background-removal (AGPL, não cabe num produto de cliente) e o BiRefNet lite
 * (MIT, mas em 1024 px estoura a memória do WebAssembly e o limite de buffers do WebGPU).
 */

const MODELO = "onnx-community/ormbg-ONNX";

type Saida = { toCanvas: () => HTMLCanvasElement | OffscreenCanvas };
type Segmentador = (entrada: unknown) => Promise<Saida | Saida[]>;
type Dispositivo = "webgpu" | "wasm";

const carregados = new Map<Dispositivo, Promise<Segmentador>>();
let gpuFalhou = false;

export type Progresso = { etapa: "baixando" | "preparando" | "recortando"; porcento?: number };

// Sem a placa por enquanto: num teste (12/12/2026) o WebGPU estourou o limite de buffers da placa, e depois de
// iniciado o runtime não volta para o processador na mesma página. Para ligar, troque para true e teste.
const USAR_GPU = false;

async function temGpu() {
  if (!USAR_GPU || gpuFalhou || typeof navigator === "undefined" || !("gpu" in navigator)) return false;
  const gpu = (navigator as unknown as { gpu: { requestAdapter: () => Promise<unknown> } }).gpu;
  return Boolean(await gpu.requestAdapter().catch(() => null));
}

function segmentador(dispositivo: Dispositivo, aoProgredir?: (p: Progresso) => void): Promise<Segmentador> {
  let p = carregados.get(dispositivo);
  if (!p) {
    p = (async () => {
      const { pipeline, env } = await import("@huggingface/transformers");
      env.allowLocalModels = false;
      const arquivos = new Map<string, { carregado: number; total: number }>();
      const seg = await pipeline("background-removal", MODELO, {
        dtype: dispositivo === "webgpu" ? "fp16" : "q8",
        device: dispositivo,
        progress_callback: (info: { status: string; file?: string; loaded?: number; total?: number }) => {
          if (info.status === "progress" && info.file) {
            arquivos.set(info.file, { carregado: info.loaded ?? 0, total: info.total ?? 0 });
            const total = [...arquivos.values()].reduce((s, a) => s + a.total, 0);
            const carregado = [...arquivos.values()].reduce((s, a) => s + a.carregado, 0);
            aoProgredir?.({ etapa: "baixando", porcento: total ? Math.round((carregado / total) * 100) : undefined });
          }
          if (info.status === "ready") aoProgredir?.({ etapa: "preparando" });
        },
      });
      return seg as unknown as Segmentador;
    })();
    p.catch(() => carregados.delete(dispositivo));
    carregados.set(dispositivo, p);
  }
  return p;
}

async function rodar(dispositivo: Dispositivo, url: string, aoProgredir?: (p: Progresso) => void) {
  const segmentar = await segmentador(dispositivo, aoProgredir);
  aoProgredir?.({ etapa: "recortando" });
  // Com uma imagem só, o pipeline devolve o resultado direto; com várias, uma lista.
  const resultado = await segmentar(url);
  const saida = Array.isArray(resultado) ? resultado[0] : resultado;
  return saida.toCanvas();
}

/** A peça sem o fundo, numa tela do mesmo tamanho da foto (o fundo vira transparente). */
export async function tirarFundo(foto: HTMLCanvasElement, aoProgredir?: (p: Progresso) => void): Promise<HTMLCanvasElement> {
  const url = foto.toDataURL("image/png");
  let recortada: HTMLCanvasElement | OffscreenCanvas;
  if (await temGpu()) {
    try {
      recortada = await rodar("webgpu", url, aoProgredir);
    } catch (e) {
      console.warn("Recorte na placa de vídeo falhou; indo para o processador.", e);
      gpuFalhou = true;
      recortada = await rodar("wasm", url, aoProgredir);
    }
  } else {
    recortada = await rodar("wasm", url, aoProgredir);
  }
  // Volta para o tamanho da foto (o modelo pode devolver em outra escala) numa tela comum.
  const c = novaTela(foto.width, foto.height);
  const ctx = c.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(recortada as CanvasImageSource, 0, 0, c.width, c.height);
  return c;
}
