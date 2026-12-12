"use client";

import { Palco } from "@/painel/ui/dinheiro/onboarding/visual";
import { Check, Clock } from "@/painel/ui/dinheiro/simbolos";
import Link from "next/link";
import { useState, useTransition } from "react";
import { useAvisar } from "@/painel/ui/dinheiro/avisos";
import { Botao, Campo, CampoDinheiro } from "@/painel/ui/dinheiro/ui";
import { criarAjuste, registrarConferencia } from "@/painel/dinheiro/dados/acoes-conferencia";
import { formatarReais, mesLongo } from "@/painel/dinheiro/lib/formato";

type PorMes = Record<string, { esperado: number; previstos: number }>;

/**
 * T28 + P10: digite o saldo do banco; a diferença aparece na hora.
 * Com diferença: revisar o que ainda está previsto (D5) ou criar um ajuste com motivo.
 */
export function Conferidor({ porMes, hoje, mesInicio }: { porMes: PorMes; hoje: string; mesInicio: string }) {
  const avisar = useAvisar();
  const [saldo, setSaldo] = useState<number | null>(null);
  const [data, setData] = useState(hoje);
  const [registrada, setRegistrada] = useState<{ mes: string; diferenca: number } | null>(null);
  const [motivo, setMotivo] = useState("");
  const [erros, setErros] = useState<Record<string, string>>({});
  const [pendente, iniciar] = useTransition();
  const mes = data.slice(0, 7);
  const doMes = porMes[mes];
  const diferenca = saldo !== null && doMes ? saldo - doMes.esperado : null;

  function registrar() {
    if (saldo === null) return setErros({ saldo: "Digite o saldo que aparece no app do banco." });
    setErros({});
    iniciar(async () => {
      const r = await registrarConferencia({ saldoBanco: saldo, data });
      if (!r.ok) return setErros({ ...(r.campos ?? {}), geral: r.erro });
      setRegistrada({ mes: r.dados.mes, diferenca: r.dados.diferenca });
      avisar({ texto: r.dados.diferenca === 0 ? "Conferência registrada: bateu com o banco." : "Conferência registrada." });
    });
  }

  function ajustar() {
    if (!registrada) return;
    if (motivo.trim().length < 3) return setErros({ motivo: "Explique o motivo, por exemplo: tarifa do banco." });
    iniciar(async () => {
      const r = await criarAjuste({ mes: registrada.mes, valor: registrada.diferenca, motivo });
      if (!r.ok) return setErros({ ...(r.campos ?? {}), geral: r.erro });
      avisar({ texto: `Ajuste de ${formatarReais(registrada.diferenca)} criado em ${mesLongo(registrada.mes)}.` });
      setRegistrada(null);
      setSaldo(null);
      setMotivo("");
    });
  }

  return (
    <section aria-labelledby="conferir-agora" className="superficie space-y-5 p-5 md:p-6" data-tour="conferir-form">
      <div className="flex flex-col items-center gap-4 text-center">
        <Palco src={diferenca === 0 ? "/ilustracoes/mao-moeda.webp" : "/ilustracoes/ob-lupa.webp"} tamanho={150} cantos={diferenca !== 0} />
        <h2 id="conferir-agora" className="titulo text-[1.25rem]">
          Conferir agora
        </h2>
      </div>
      <CampoDinheiro
        grande
        id="saldo"
        rotulo="Saldo no app do banco (R$)"
        valor={saldo}
        aoMudar={(v) => {
          setSaldo(v);
          setRegistrada(null);
        }}
        permitirNegativo
        erro={erros.saldo ?? erros.saldoBanco}
        autoFocus
      />
      <Campo id="data" type="date" rotulo="Data" value={data} max={hoje} min={`${mesInicio}-01`} onChange={(e) => setData(e.target.value)} erro={erros.data} className="max-w-56" />

      {doMes ? (
        <dl className="space-y-1.5 rounded-cartao bg-nevoa p-4 text-[0.9375rem]">
          <div className="flex justify-between gap-3">
            <dt className="text-grafite">No app, só o que já aconteceu</dt>
            <dd className="numero font-semibold">{formatarReais(doMes.esperado)}</dd>
          </div>
          {diferenca !== null ? (
            <div className="flex justify-between gap-3">
              <dt className="text-grafite">Diferença</dt>
              <dd className={`numero font-bold ${diferenca === 0 ? "text-pago" : "text-atrasado"}`}>
                {diferenca === 0 ? (
                  <span className="inline-flex items-center gap-1">
                    <Check aria-hidden className="size-4" strokeWidth={2.5} /> Bateu
                  </span>
                ) : (
                  formatarReais(diferenca)
                )}
              </dd>
            </div>
          ) : null}
        </dl>
      ) : (
        <p className="text-sm text-cinza">Escolha uma data a partir de {mesLongo(mesInicio)}.</p>
      )}

      {erros.geral ? (
        <p role="alert" className="text-sm font-medium text-negativo">
          {erros.geral}
        </p>
      ) : null}

      {registrada && registrada.diferenca !== 0 ? (
        <div className="space-y-4 border-t border-linha pt-5">
          <p className="font-semibold">Não bateu. O que fazer com {formatarReais(registrada.diferenca)}?</p>
          {porMes[registrada.mes]?.previstos ? (
            <Link
              href={`/painel/dinheiro/mes/${registrada.mes}`}
              className="flex items-center gap-2 rounded-cartao bg-atrasado-fundo px-4 py-3 text-sm font-medium text-atrasado hover:underline"
            >
              <Clock aria-hidden className="size-4 shrink-0" />
              Revisar os {porMes[registrada.mes].previstos} itens ainda previstos em {mesLongo(registrada.mes)}: algum já foi pago?
            </Link>
          ) : null}
          <Campo id="motivo" rotulo="Ou crie um ajuste. Motivo" value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ex.: tarifa do banco, arredondamento" erro={erros.motivo} />
          <Botao variante="secundario" carregando={pendente} onClick={ajustar}>
            Criar ajuste de {formatarReais(registrada.diferenca)}
          </Botao>
        </div>
      ) : (
        <Botao carregando={pendente} onClick={registrar} disabled={!doMes}>
          Registrar conferência
        </Botao>
      )}
    </section>
  );
}
