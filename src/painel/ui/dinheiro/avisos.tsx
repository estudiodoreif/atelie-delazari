"use client";

import { X } from "@/painel/ui/dinheiro/simbolos";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";

// Aviso discreto por alguns segundos, com "Desfazer" quando cabe (E08), e erro ao salvar com "Tentar de novo" (E09).

export type Aviso = {
  id: number;
  texto: string;
  acao?: { rotulo: string; executar: () => void | Promise<void> };
  tipo?: "sucesso" | "erro";
};

const Contexto = createContext<(aviso: Omit<Aviso, "id">) => void>(() => {});

export function useAvisar() {
  return useContext(Contexto);
}

const DURACAO = 6000;

export function ProvedorDeAvisos({ children }: { children: ReactNode }) {
  const [avisos, setAvisos] = useState<Aviso[]>([]);
  const proximo = useRef(1);

  const fechar = useCallback((id: number) => setAvisos((lista) => lista.filter((a) => a.id !== id)), []);
  const avisar = useCallback((aviso: Omit<Aviso, "id">) => {
    const id = proximo.current++;
    setAvisos((lista) => [...lista.slice(-2), { ...aviso, id }]);
  }, []);

  return (
    <Contexto.Provider value={avisar}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-[var(--acima-da-barra)] z-50 flex flex-col items-center gap-2 px-4 md:items-center md:px-6 lg:bottom-6"
      >
        {avisos.map((a) => (
          <ItemAviso key={a.id} aviso={a} fechar={() => fechar(a.id)} />
        ))}
      </div>
    </Contexto.Provider>
  );
}

function ItemAviso({ aviso, fechar }: { aviso: Aviso; fechar: () => void }) {
  const [pausado, setPausado] = useState(false);
  useEffect(() => {
    if (pausado || aviso.tipo === "erro") return;
    const t = setTimeout(fechar, DURACAO);
    return () => clearTimeout(t);
  }, [pausado, fechar, aviso.tipo]);

  return (
    <div
      role={aviso.tipo === "erro" ? "alert" : "status"}
      onMouseEnter={() => setPausado(true)}
      onMouseLeave={() => setPausado(false)}
      onFocus={() => setPausado(true)}
      onBlur={() => setPausado(false)}
      className={`pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-full py-2.5 pr-2 pl-5 text-[0.9375rem] ${
        aviso.tipo === "erro" ? "vidro text-negativo" : "vidro-escuro"
      }`}
    >
      <span className="flex-1">{aviso.texto}</span>
      {aviso.acao ? (
        <button
          type="button"
          onClick={async () => {
            fechar();
            await aviso.acao!.executar();
          }}
          className="min-h-9 shrink-0 rounded-[10px] border border-current px-3.5 font-semibold transition-opacity hover:opacity-80"
        >
          {aviso.acao.rotulo}
        </button>
      ) : null}
      <button type="button" onClick={fechar} aria-label="Fechar aviso" className="grid size-9 shrink-0 place-items-center rounded-full hover:bg-papel/15">
        <X aria-hidden className="size-4" />
      </button>
    </div>
  );
}
