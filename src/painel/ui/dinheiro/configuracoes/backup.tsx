"use client";

import { useRef, useState, useTransition } from "react";
import { useAvisar } from "@/painel/ui/dinheiro/avisos";
import { Botao } from "@/painel/ui/dinheiro/ui";
import { restaurar } from "@/painel/dinheiro/dados/acoes-backup";

/** Restaurar um backup (.json): substitui todos os dados da conta logada. Pede confirmação. */
export function RestaurarBackup() {
  const avisar = useAvisar();
  const entrada = useRef<HTMLInputElement>(null);
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [erro, setErro] = useState<string>();
  const [pendente, iniciar] = useTransition();

  return (
    <div>
      <Botao variante="secundario" onClick={() => entrada.current?.click()}>
        Restaurar de um backup
      </Botao>
      <input
        ref={entrada}
        type="file"
        accept="application/json,.json"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          setErro(undefined);
          setArquivo(e.target.files?.[0] ?? null);
          e.target.value = "";
        }}
      />
      {arquivo ? (
        <div role="alertdialog" aria-label="Restaurar backup" className="mt-3 max-w-md rounded-cartao bg-atrasado-fundo p-4">
          <p className="font-semibold text-atrasado">Substituir todos os dados desta conta pelos do arquivo {arquivo.name}?</p>
          <p className="mt-1 text-sm text-grafite">O que está nesta conta agora (saldo, lançamentos, contas fixas, cartões) é apagado, sem desfazer. O login continua o mesmo.</p>
          {erro ? <p className="mt-2 text-sm font-medium text-negativo">{erro}</p> : null}
          <div className="mt-3 flex gap-2">
            <Botao
              carregando={pendente}
              onClick={() =>
                iniciar(async () => {
                  const r = await restaurar({ conteudo: await arquivo.text() });
                  if (!r.ok) return setErro(r.erro);
                  setArquivo(null);
                  avisar({ texto: `Backup restaurado: ${r.dados.lancamentos} lançamentos e todo o resto.` });
                })
              }
            >
              Substituir e restaurar
            </Botao>
            <Botao variante="secundario" onClick={() => setArquivo(null)}>
              Cancelar
            </Botao>
          </div>
        </div>
      ) : null}
    </div>
  );
}
