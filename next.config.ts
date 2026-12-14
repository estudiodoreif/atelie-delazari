import { withPayload } from "@payloadcms/next/withPayload";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // O site, o painel e o /admin do Payload têm layouts raiz separados (app/(site), app/(painel) e
    // app/(payload)); o 404 de um endereço que não existe vem de app/global-not-found.tsx.
    globalNotFound: true,
    // Fotos e backups passam por ações de servidor. As fotos já chegam reduzidas (src/painel/fotos/reduzir.ts);
    // 4 MB fica abaixo do teto de 4,5 MB da Vercel.
    serverActions: { bodySizeLimit: "4mb" },
  },
};

export default withPayload(nextConfig);
