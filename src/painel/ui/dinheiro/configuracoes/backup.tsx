"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { useAvisar } from "@/painel/ui/dinheiro/avisos";
import { Botao } from "@/painel/ui/dinheiro/ui";
import { recomecarFinancas, restaurar } from "@/painel/dinheiro/dados/acoes-backup";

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

/**
 * Recomeçar as finanças (12/12/2026): para quem começou à mão e agora quer usar o extrato. Primeiro baixa o
 * backup (o botão de apagar só libera depois), depois apaga tudo e abre o Começar.
 */
export function RecomecarFinancas() {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [baixou, setBaixou] = useState(false);
  const [erro, setErro] = useState<string>();
  const [pendente, iniciar] = useTransition();

  return (
    <div>
      <Botao variante="secundario" onClick={() => setAberto(true)}>
        Recomeçar as finanças
      </Botao>
      {aberto ? (
        <div role="alertdialog" aria-label="Recomeçar as finanças" className="mt-3 max-w-md rounded-cartao bg-atrasado-fundo p-4">
          <p className="font-semibold text-atrasado">Apagar as finanças e começar de novo?</p>
          <p className="mt-1 text-sm text-grafite">
            Sai tudo daqui: a conta, os lançamentos, os cartões, as categorias, as contas fixas e os investimentos. Depois o Começar abre de novo, para
            importar o extrato do banco. Os recebimentos dos pedidos voltam sozinhos.
          </p>
          <ol className="mt-3 space-y-2 text-sm">
            <li className="flex items-center gap-2">
              <span className="font-semibold">1.</span>
              <a href="/painel/dinheiro/api/backup" onClick={() => setBaixou(true)} className="font-medium text-tinta underline underline-offset-4">
                Baixar o backup antes
              </a>
              {baixou ? <span className="text-cinza">· baixado</span> : null}
            </li>
            <li className="text-grafite">
              <span className="font-semibold">2.</span> Apagar e recomeçar. Se mudar de ideia, o backup restaura tudo.
            </li>
          </ol>
          {erro ? <p className="mt-2 text-sm font-medium text-negativo">{erro}</p> : null}
          <div className="mt-3 flex gap-2">
            <Botao
              carregando={pendente}
              disabled={!baixou}
              onClick={() =>
                iniciar(async () => {
                  const r = await recomecarFinancas({ confirmo: true });
                  if (!r.ok) return setErro(r.erro);
                  router.push("/painel/dinheiro/comecar");
                })
              }
            >
              Apagar e recomeçar
            </Botao>
            <Botao
              variante="secundario"
              onClick={() => {
                setAberto(false);
                setBaixou(false);
              }}
            >
              Cancelar
            </Botao>
          </div>
        </div>
      ) : null}
    </div>
  );
}
