/**
 * Foto do celular pronta para enviar (14/12/2026). O envio passa por uma ação de servidor, e a Vercel não aceita
 * corpo acima de 4,5 MB; uma foto de celular tem de 3 a 12 MB. Aqui, no aparelho, a foto desce para no máximo
 * 2400 px no lado maior (o site mostra bem menos que isso) e é recomprimida: JPG continua JPG; PNG e WebP viram
 * WebP, que guarda a transparência. Foto pequena passa como veio.
 */
const LADO_MAXIMO = 2400;
const JA_CABE = 900 * 1024;

export async function reduzirParaEnviar(arquivo: File): Promise<File> {
  if (!arquivo.type.startsWith("image/") || arquivo.type === "image/gif" || arquivo.type === "image/svg+xml") return arquivo;
  let bitmap: ImageBitmap;
  try {
    // "from-image": respeita a rotação que o celular grava no arquivo (EXIF).
    bitmap = await createImageBitmap(arquivo, { imageOrientation: "from-image" });
  } catch {
    return arquivo; // Formato que o navegador não abre: vai como veio, e o servidor decide.
  }
  const maior = Math.max(bitmap.width, bitmap.height);
  if (arquivo.size <= JA_CABE && maior <= LADO_MAXIMO) {
    bitmap.close();
    return arquivo;
  }
  const transparente = arquivo.type !== "image/jpeg";
  let lado = Math.min(LADO_MAXIMO, maior);
  for (let tentativa = 0; tentativa < 4; tentativa++) {
    const escala = lado / maior;
    const tela = document.createElement("canvas");
    tela.width = Math.round(bitmap.width * escala);
    tela.height = Math.round(bitmap.height * escala);
    const ctx = tela.getContext("2d")!;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bitmap, 0, 0, tela.width, tela.height);
    const tipo = transparente ? "image/webp" : "image/jpeg";
    const blob = await new Promise<Blob | null>((r) => tela.toBlob(r, tipo, 0.86));
    // Safari antigo não gera WebP (devolve PNG): aceita, desde que caiba.
    if (blob && blob.size <= 3.5 * 1024 * 1024) {
      bitmap.close();
      const ext = blob.type === "image/webp" ? "webp" : blob.type === "image/png" ? "png" : "jpg";
      const nome = arquivo.name.replace(/\.[a-z0-9]+$/i, "") || "foto";
      return new File([blob], `${nome}.${ext}`, { type: blob.type });
    }
    lado = Math.round(lado * 0.75);
  }
  bitmap.close();
  return arquivo;
}
