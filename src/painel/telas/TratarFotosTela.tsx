"use client";

import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import Icon from "@/painel/ui/Icon";
import PageHeader from "@/painel/ui/PageHeader";

// O editor (e o recorte, que é pesado) só carrega quando chega uma foto.
const EditorFoto = dynamic(() => import("@/painel/fotos/EditorFoto"), { ssr: false });

/**
 * Tratar fotos (12/12/2026): ferramenta auxiliar, solta do cadastro. Escolhe uma foto, trata e baixa; depois
 * a foto pronta vai para onde quiser, como qualquer outra.
 */
export default function TratarFotosTela() {
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [arrastando, setArrastando] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const escolher = (f: File | undefined) => {
    if (f && f.type.startsWith("image/")) setArquivo(f);
    if (input.current) input.current.value = "";
  };

  return (
    <div className="mx-auto w-full max-w-[1100px]">
      <PageHeader
        title="Tratar fotos"
        subtitle="Tire o fundo, endireite e acerte a luz e a cor de uma foto. Depois é só baixar e usar onde quiser: no cadastro da peça, nas imagens do site ou no Instagram."
      />
      {arquivo ? (
        <EditorFoto key={`${arquivo.name}-${arquivo.lastModified}-${arquivo.size}`} arquivo={arquivo} aoTrocar={() => input.current?.click()} />
      ) : (
        <button
          type="button"
          onClick={() => input.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setArrastando(true);
          }}
          onDragLeave={() => setArrastando(false)}
          onDrop={(e) => {
            e.preventDefault();
            setArrastando(false);
            escolher(e.dataTransfer.files[0]);
          }}
          className={`flex min-h-[340px] w-full flex-col items-center justify-center gap-2 rounded-[16px] border border-dashed p-8 text-center transition-colors ${
            arrastando ? "border-[var(--foreground)] bg-[var(--hover)]" : "border-[var(--line)] bg-[var(--panel)] hover:border-[var(--foreground)]"
          }`}
        >
          <Icon name="photo_camera" className="size-8 text-[var(--ink-faint)]" />
          <span className="text-[15px] font-medium">Escolher ou soltar uma foto</span>
          <span className="max-w-[380px] text-[13px] text-[var(--ink-faint)]">
            JPG, PNG ou WebP. A foto não sai do seu aparelho: o recorte é feito aqui mesmo.
          </span>
        </button>
      )}
      <input ref={input} type="file" accept="image/png,image/webp,image/jpeg" className="hidden" onChange={(e) => escolher(e.target.files?.[0])} />
    </div>
  );
}
