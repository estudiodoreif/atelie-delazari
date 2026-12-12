"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import Icon from "@/painel/ui/Icon";
import PageHeader, { chip, ICON_BUTTON, PRIMARY } from "@/painel/ui/PageHeader";
import Peek, { DeleteButton } from "@/painel/ui/Peek";
import { useToast } from "@/painel/ui/Toasts";
import { emitChange } from "@/painel/ui/events";
import { Campo, CampoReais, INPUT } from "@/painel/ui/campos";
import { Block, Empty, Meter, Tile } from "@/painel/ui/ui";
import { replaceParams } from "@/painel/ui/useOpenParam";
import { apagarLancamento, marcarPago, salvarLancamento } from "@/painel/acoes";
import { CATEGORIAS_CAIXA, FORMAS_PAGAMENTO, rotulo, TIPOS_LANCAMENTO, type TipoLancamento } from "@/painel/opcoes";
import { atrasado, diaCurto, hoje, reais } from "@/painel/formato";
import type { LancamentoLinha } from "@/painel/types";

// O caixa do ateliê: o que entrou e saiu no mês, o que falta receber e pagar, e para onde vai o dinheiro.
// Os sinais e restantes dos pedidos chegam sozinhos quando um pedido é confirmado; o resto se lança aqui.

const mesDe = (dia: string) => dia.slice(0, 7);
const nomeDoMes = (mes: string) => {
  const nome = new Date(`${mes}-15T12:00:00`).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
  return nome.charAt(0).toUpperCase() + nome.slice(1);
};
const outroMes = (mes: string, por: number) => {
  const d = new Date(`${mes}-15T12:00:00`);
  d.setMonth(d.getMonth() + por);
  return d.toISOString().slice(0, 7);
};
/** O dia que conta para o mês: quando foi pago, ou quando vence. */
const diaDoMes = (l: LancamentoLinha) => l.pagoEm ?? l.vencimento;

type Rascunho = Omit<LancamentoLinha, "id" | "pedido" | "cliente"> & { id: number | null; pedido: LancamentoLinha["pedido"]; cliente: LancamentoLinha["cliente"] };
const novoRascunho = (tipo: TipoLancamento = "saida"): Rascunho => ({
  id: null,
  tipo,
  descricao: "",
  categoria: tipo === "entrada" ? "venda" : "madeira",
  valor: 0,
  vencimento: hoje(),
  pagoEm: hoje(),
  forma: "pix",
  pedido: null,
  cliente: null,
});

function Ficha({ inicial, onFechar, onSalvo, onApagado }: { inicial: Rascunho; onFechar: () => void; onSalvo: (l: LancamentoLinha) => void; onApagado: (id: number) => void }) {
  const [l, setL] = useState(inicial);
  const [salvando, setSalvando] = useState(false);
  const toast = useToast();
  const set = (p: Partial<Rascunho>) => setL((a) => ({ ...a, ...p }));
  const categorias = CATEGORIAS_CAIXA.filter((c) => c.tipo === l.tipo);

  const salvar = async () => {
    if (!l.descricao.trim()) return toast({ text: "Falta a descrição.", tone: "error" });
    if (!l.valor) return toast({ text: "Falta o valor.", tone: "error" });
    setSalvando(true);
    try {
      const salvo = await salvarLancamento(l.id, {
        tipo: l.tipo,
        descricao: l.descricao.trim(),
        categoria: l.categoria,
        valor: l.valor,
        vencimento: l.vencimento,
        pagoEm: l.pagoEm,
        forma: l.forma,
      });
      emitChange();
      toast({ text: l.id ? "Lançamento salvo" : "Lançado" });
      onSalvo(salvo);
    } catch (e) {
      toast({ text: e instanceof Error ? e.message : "Não foi possível salvar.", tone: "error" });
    } finally {
      setSalvando(false);
    }
  };

  return (
    <Peek
      label={l.id ? "Lançamento" : "Novo lançamento"}
      onClose={onFechar}
      footer={
        <div className="flex items-center justify-between gap-3">
          {l.id ? (
            <DeleteButton
              label="Apagar"
              onDelete={async () => {
                await apagarLancamento(l.id as number);
                emitChange();
                toast({ text: "Lançamento apagado" });
                onApagado(l.id as number);
              }}
            />
          ) : (
            <span />
          )}
          <button type="button" onClick={salvar} disabled={salvando} className={PRIMARY}>
            <Icon name="check" className="size-[18px]" /> {salvando ? "Salvando…" : l.id ? "Salvar" : "Lançar"}
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-5">
        <div className="flex gap-2">
          {TIPOS_LANCAMENTO.map((t) => (
            <button
              key={t.value}
              type="button"
              onClick={() => set({ tipo: t.value, categoria: t.value === "entrada" ? "venda" : "madeira" })}
              className={chip(l.tipo === t.value)}
            >
              {t.label}
            </button>
          ))}
        </div>
        <Campo label="Descrição">
          <input value={l.descricao} onChange={(e) => set({ descricao: e.target.value })} placeholder={l.tipo === "saida" ? "Tábuas de nogueira, serraria" : "Venda na feira"} className={INPUT} autoFocus={!l.id} />
        </Campo>
        <div className="grid gap-5 sm:grid-cols-2">
          <Campo label="Valor">
            <CampoReais value={l.valor || null} onChange={(v) => set({ valor: v ?? 0 })} />
          </Campo>
          <Campo label="Categoria">
            <select value={l.categoria} onChange={(e) => set({ categoria: e.target.value })} className={INPUT}>
              {categorias.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </Campo>
          <Campo label="Vence em">
            <input type="date" value={l.vencimento} onChange={(e) => set({ vencimento: e.target.value || hoje() })} className={INPUT} />
          </Campo>
          <Campo label={l.tipo === "entrada" ? "Recebido em" : "Pago em"} dica="Vazio: ainda não foi.">
            <input type="date" value={l.pagoEm ?? ""} onChange={(e) => set({ pagoEm: e.target.value || null })} className={INPUT} />
          </Campo>
          <Campo label="Forma">
            <select value={l.forma ?? ""} onChange={(e) => set({ forma: e.target.value || null })} className={INPUT}>
              <option value="">—</option>
              {FORMAS_PAGAMENTO.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </select>
          </Campo>
        </div>
        {l.pedido ? (
          <p className="text-[13px] text-[var(--ink-soft)]">
            Veio do{" "}
            <Link href={`/painel/pedidos/${l.pedido.id}`} className="underline underline-offset-2">
              pedido #{l.pedido.numero}
            </Link>
            {l.cliente ? `, de ${l.cliente.nome}` : ""}.
          </p>
        ) : null}
      </div>
    </Peek>
  );
}

function Linha({ l, onAbrir, onPago, compacta }: { l: LancamentoLinha; onAbrir: () => void; onPago: () => void; compacta?: boolean }) {
  const late = !l.pagoEm && atrasado(l.vencimento);
  return (
    <div className="flex items-center gap-3 px-4 py-2.5 hover:bg-[var(--hover)]">
      <button type="button" onClick={onAbrir} className="flex min-w-0 flex-1 items-center gap-3 text-left">
        <span className={`${compacta ? "w-12" : "w-14"} flex-none text-[12.5px] tabular-nums ${late ? "font-medium text-[var(--late)]" : "text-[var(--ink-faint)]"}`}>{diaCurto(diaDoMes(l))}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[14px]">{l.descricao}</span>
          <span className="block truncate text-[12px] text-[var(--ink-faint)]">
            {[compacta ? null : rotulo(CATEGORIAS_CAIXA, l.categoria), l.cliente?.nome, l.pagoEm ? rotulo(FORMAS_PAGAMENTO, l.forma) : late ? "atrasado" : `vence ${diaCurto(l.vencimento)}`].filter(Boolean).join(" · ")}
          </span>
        </span>
        <span className={`${compacta ? "" : "w-28"} flex-none text-right text-[14px] tabular-nums ${l.tipo === "entrada" ? "" : "text-[var(--ink-soft)]"} ${l.pagoEm ? "" : "opacity-60"}`}>
          {l.tipo === "entrada" ? "+" : "−"} {reais(l.valor)}
        </span>
      </button>
      <button
        type="button"
        onClick={onPago}
        title={l.pagoEm ? "Desmarcar" : l.tipo === "entrada" ? "Marcar recebido hoje" : "Marcar pago hoje"}
        aria-label={l.pagoEm ? `Desmarcar ${l.descricao}` : `Marcar ${l.descricao} como ${l.tipo === "entrada" ? "recebido" : "pago"}`}
        className={`${ICON_BUTTON} size-8 ${l.pagoEm ? "text-[var(--s-done)]" : "text-[var(--ink-faint)]"}`}
      >
        <Icon name={l.pagoEm ? "check" : "schedule"} className="size-[18px]" />
      </button>
    </div>
  );
}

export default function CaixaTela({ lancamentos: inicial }: { lancamentos: LancamentoLinha[] }) {
  const [lancamentos, setLancamentos] = useState(inicial);
  useEffect(() => setLancamentos(inicial), [inicial]);
  const params = useSearchParams();
  const router = useRouter();
  const toast = useToast();
  const mes = params.get("mes") ?? mesDe(hoje());
  const abertoId = Number(params.get("lancamento")) || null;
  const novo = params.get("novo") === "1";
  const aberto = abertoId ? lancamentos.find((l) => l.id === abertoId) : null;

  const fechar = () => {
    const url = new URL(window.location.href);
    url.searchParams.delete("lancamento");
    url.searchParams.delete("novo");
    window.history.pushState(null, "", url);
  };
  const abrir = (id: number) => {
    const url = new URL(window.location.href);
    url.searchParams.set("lancamento", String(id));
    url.searchParams.delete("novo");
    window.history.pushState(null, "", url);
  };

  const doMes = useMemo(() => lancamentos.filter((l) => mesDe(diaDoMes(l)) === mes).sort((a, b) => diaDoMes(b).localeCompare(diaDoMes(a))), [lancamentos, mes]);
  const pagos = doMes.filter((l) => l.pagoEm);
  const entrou = pagos.filter((l) => l.tipo === "entrada").reduce((s, l) => s + l.valor, 0);
  const saiu = pagos.filter((l) => l.tipo === "saida").reduce((s, l) => s + l.valor, 0);
  const aReceber = lancamentos.filter((l) => l.tipo === "entrada" && !l.pagoEm).sort((a, b) => a.vencimento.localeCompare(b.vencimento));
  const aPagar = lancamentos.filter((l) => l.tipo === "saida" && !l.pagoEm);
  const receberAtrasado = aReceber.filter((l) => atrasado(l.vencimento)).reduce((s, l) => s + l.valor, 0);
  const porCategoria = CATEGORIAS_CAIXA.filter((c) => c.tipo === "saida")
    .map((c) => ({ ...c, total: pagos.filter((l) => l.tipo === "saida" && l.categoria === c.value).reduce((s, l) => s + l.valor, 0) }))
    .filter((c) => c.total > 0)
    .sort((a, b) => b.total - a.total);

  const alternarPago = async (l: LancamentoLinha) => {
    const dia = l.pagoEm ? null : hoje();
    setLancamentos((lista) => lista.map((x) => (x.id === l.id ? { ...x, pagoEm: dia } : x)));
    try {
      await marcarPago(l.id, dia);
      emitChange();
      toast({ text: dia ? `${l.descricao}: ${l.tipo === "entrada" ? "recebido" : "pago"}` : `${l.descricao}: em aberto de novo`, action: { label: "Desfazer", run: () => alternarPago({ ...l, pagoEm: dia }) } });
      router.refresh();
    } catch (e) {
      setLancamentos((lista) => lista.map((x) => (x.id === l.id ? l : x)));
      toast({ text: e instanceof Error ? e.message : "Não foi possível marcar.", tone: "error" });
    }
  };

  const trocar = (l: LancamentoLinha) => setLancamentos((lista) => (lista.some((x) => x.id === l.id) ? lista.map((x) => (x.id === l.id ? l : x)) : [l, ...lista]));

  return (
    <main className="mx-auto w-full max-w-[1200px] px-5 pb-20 sm:px-8">
      <PageHeader
        title="Caixa"
        subtitle="O que entrou, o que saiu e o que ainda falta receber."
        actions={
          <span className="flex items-center gap-1">
            <button type="button" onClick={() => replaceParams({ mes: outroMes(mes, -1) })} aria-label="Mês anterior" className={ICON_BUTTON}>
              <Icon name="chevron_left" className="size-5" />
            </button>
            <span className="min-w-[132px] text-center text-[14px] font-medium">{nomeDoMes(mes)}</span>
            <button type="button" onClick={() => replaceParams({ mes: outroMes(mes, 1) })} aria-label="Próximo mês" className={ICON_BUTTON}>
              <Icon name="chevron_right" className="size-5" />
            </button>
          </span>
        }
      />

      <div className="mb-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile label="Entrou" icon="savings" value={reais(entrou)} note={`${pagos.filter((l) => l.tipo === "entrada").length} recebimento(s) no mês`} />
        <Tile label="Saiu" icon="payments" value={reais(saiu)} note={`${pagos.filter((l) => l.tipo === "saida").length} pagamento(s) no mês`} />
        <Tile label="Sobrou" icon="trending_up" value={reais(entrou - saiu)} alert={entrou - saiu < 0} note="Entrou menos saiu" />
        <Tile label="A receber" icon="account_balance_wallet" value={reais(aReceber.reduce((s, l) => s + l.valor, 0))} alert={receberAtrasado > 0} note={receberAtrasado ? `${reais(receberAtrasado)} atrasado` : aPagar.length ? `e ${reais(aPagar.reduce((s, l) => s + l.valor, 0))} a pagar` : "Nada atrasado"} />
      </div>

      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_400px]">
        <Block title={`Lançamentos de ${nomeDoMes(mes).split(" ")[0].toLowerCase()}`}>
          {doMes.length ? (
            <div className="card divide-y divide-[var(--line)] overflow-hidden">
              {doMes.map((l) => (
                <Linha key={l.id} l={l} onAbrir={() => abrir(l.id)} onPago={() => alternarPago(l)} />
              ))}
            </div>
          ) : (
            <Empty>Nada lançado neste mês.</Empty>
          )}
        </Block>
        <div className="flex flex-col gap-8">
          <Block title="A receber">
            {aReceber.length ? (
              <div className="card divide-y divide-[var(--line)] overflow-hidden">
                {aReceber.slice(0, 8).map((l) => (
                  <Linha key={l.id} compacta l={l} onAbrir={() => abrir(l.id)} onPago={() => alternarPago(l)} />
                ))}
              </div>
            ) : (
              <Empty>Nada a receber.</Empty>
            )}
          </Block>
          <Block title="Para onde foi">
            {porCategoria.length ? (
              <div className="card flex flex-col gap-3 p-4">
                {porCategoria.map((c) => (
                  <div key={c.value} className="flex flex-col gap-1.5">
                    <span className="flex justify-between text-[13px]">
                      <span>{c.label}</span>
                      <span className="tabular-nums text-[var(--ink-soft)]">{reais(c.total)}</span>
                    </span>
                    <Meter value={c.total} max={saiu} />
                  </div>
                ))}
              </div>
            ) : (
              <Empty>Nenhuma saída paga neste mês.</Empty>
            )}
          </Block>
        </div>
      </div>

      {novo ? (
        <Ficha key="novo" inicial={novoRascunho()} onFechar={fechar} onSalvo={(l) => { trocar(l); abrir(l.id); router.refresh(); }} onApagado={fechar} />
      ) : aberto ? (
        <Ficha key={aberto.id} inicial={aberto} onFechar={fechar} onSalvo={(l) => { trocar(l); router.refresh(); }} onApagado={(id) => { setLancamentos((lista) => lista.filter((x) => x.id !== id)); fechar(); router.refresh(); }} />
      ) : null}
    </main>
  );
}
