import { withPayload } from "@payloadcms/next/withPayload";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // O site, o painel e o /admin do Payload têm layouts raiz separados (app/(site), app/(painel) e
    // app/(payload)); o 404 de um endereço que não existe vem de app/global-not-found.tsx.
    globalNotFound: true,
  },
};

export default withPayload(nextConfig);
