"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Icon from "@/painel/ui/Icon";
import PageHeader, { GHOST, PRIMARY, SECONDARY } from "@/painel/ui/PageHeader";
import { useToast } from "@/painel/ui/Toasts";
import { emitChange } from "@/painel/ui/events";
import { StatusSelect } from "@/painel/ui/StatusDot";
import { Campo, CampoNumero, CampoReais, Cartao, INPUT, TEXTAREA } from "@/painel/ui/campos";
import { apagarPedido, salvarCliente, salvarPedido, type PedidoDados } from "@/painel/acoes";
import { CANAIS, ENTREGAS, ETAPAS_EM_ANDAMENTO, FORMAS_PAGAMENTO } from "@/painel/opcoes";
import { linkWhatsapp, reais } from "@/painel/formato";
import type { ItemPedido, Opcao, PedidoCompleto } from "@/painel/types";

// A ficha do pedido: quem pediu, o que (peças do catálogo ou sob medida), quanto, como paga e como
// entrega. Confirmar o pedido lança o sinal e o restante no Caixa sozinho (src/collections/Pedidos.ts).

type Produto = { id: number; nome: string; preco: number; madeira: number | null };
export type OpcoesPedido = { clientes: (Opcao & { whatsapp?: string })[]; produtos: Produto[]; madeiras: Opcao[] };


const ITEM_VAZIO: ItemPedido = { produto: null, descricao: "", madeira: null, quantidade: 1, precoUnitario: 0, personalizacao: "" };

function Select({ value, onChange, opcoes, vazio }: { value: string | null; onChange: (v: string | null) => void; opcoes: readonly { value: string; label: string }[]; vazio?: string }) {
  return (
    <select value={value ?? ""} onChange={(e) => onChange(e.target.value || null)} className={INPUT}>
      {vazio !== undefined ? <option value="">{vazio}</option> : null}
      {opcoes.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

export default function PedidoForm({ inicial, opcoes, voltar = "/painel/pedidos" }: { inicial: PedidoCompleto; opcoes: OpcoesPedido; voltar?: string }) {
  const [p, setP] = useState(inicial);
  const [mexeu, setMexeu] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [clienteNovo, setClienteNovo] = useState<{ nome: string; whatsapp: string } | null>(null);
  const toast = useToast();
  const router = useRouter();
  const novo = !p.id;
  const set = (patch: Partial<PedidoCompleto>) => {
    setP((a) => ({ ...a, ...patch }));
    setMexeu(true);
  };
  const setItem = (i: number, patch: Partial<ItemPedido>) => set({ itens: p.itens.map((it, j) => (j === i ? { ...it, ...patch } : it)) });

  useEffect(() => {
    if (!mexeu) return;
    const aviso = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", aviso);
    return () => window.removeEventListener("beforeunload", aviso);
  }, [mexeu]);

  const subtotal = p.itens.reduce((s, i) => s + i.quantidade * i.precoUnitario, 0);
  const total = Math.max(0, subtotal - p.desconto + p.frete);
  const restante = Math.max(0, total - p.sinal);
  const escolherProduto = (i: number, id: number | null) => {
    const prod = opcoes.produtos.find((x) => x.id === id);
    setItem(i, prod ? { produto: prod.id, descricao: prod.nome, madeira: prod.madeira, precoUnitario: prod.preco } : { produto: null });
  };
  const contato = linkWhatsapp(opcoes.clientes.find((c) => c.id === p.cliente?.id)?.whatsapp);

  const salvar = async () => {
    const titulo = p.titulo.trim() || p.itens[0]?.descricao || "";
    if (!titulo) return toast({ text: "Dê um nome ao pedido ou inclua uma peça.", tone: "error" });
    if (clienteNovo && !clienteNovo.nome.trim()) return toast({ text: "Falta o nome do cliente novo.", tone: "error" });
    if (p.itens.some((i) => !i.descricao.trim())) return toast({ text: "Toda peça precisa de uma descrição.", tone: "error" });
    setSalvando(true);
    try {
      let cliente = p.cliente?.id ?? null;
      if (clienteNovo) {
        cliente = await salvarCliente(null, { nome: clienteNovo.nome.trim(), whatsapp: clienteNovo.whatsapp, email: "", cidade: "", uf: "", origem: p.canal, notas: "", ativo: true });
      }
      const dados: PedidoDados = {
        titulo,
        cliente,
        etapa: p.etapa,
        canal: p.canal,
        prazo: p.prazo,
        itens: p.itens.map(({ produto, descricao, madeira, quantidade, precoUnitario, personalizacao }) => ({ produto, descricao, madeira, quantidade, precoUnitario, personalizacao })),
        desconto: p.desconto,
        frete: p.frete,
        formaPagamento: p.formaPagamento,
        sinal: p.sinal,
        sinalPagoEm: p.sinalPagoEm,
        entrega: p.entrega,
        rastreio: p.rastreio,
        entregueEm: p.entregueEm,
        notas: p.notas,
      };
      const salvo = await salvarPedido(novo ? null : p.id, dados);
      setMexeu(false);
      setClienteNovo(null);
      emitChange();
      const lancou = ETAPAS_EM_ANDAMENTO.includes(p.etapa) && !ETAPAS_EM_ANDAMENTO.includes(inicial.etapa);
      toast({ text: lancou ? "Pedido confirmado: sinal e restante foram para o Caixa." : novo ? "Pedido criado" : "Pedido salvo" });
      if (novo) router.replace(`/painel/pedidos/${salvo.id}`);
      else {
        setP(salvo);
        router.refresh();
      }
    } catch (e) {
      toast({ text: e instanceof Error ? e.message : "Não foi possível salvar.", tone: "error" });
    } finally {
      setSalvando(false);
    }
  };

  const apagar = async () => {
    if (!window.confirm(`Apagar o pedido #${p.numero}? Os lançamentos ainda não pagos dele saem do Caixa. Para desistir sem apagar, mude a etapa para "Cancelado".`)) return;
    await apagarPedido(p.id);
    emitChange();
    toast({ text: `Pedido #${p.numero} apagado` });
    router.push(voltar);
  };

  return (
    <main className="mx-auto w-full max-w-[1200px] px-5 pb-28 sm:px-8">
      <PageHeader
        tabs={false}
        before={
          <Link href={voltar} className={`${GHOST} -ml-3 mb-3`}>
            <Icon name="arrow_back" className="size-[18px]" /> Pedidos
          </Link>
        }
        title={novo ? "Novo pedido" : `#${p.numero} ${p.titulo}`}
        subtitle={novo ? "Anote o pedido que chegou: dá para completar depois." : p.cliente ? `de ${p.cliente.nome}` : "Sem cliente"}
        actions={
          <>
            {contato ? (
              <a href={contato} target="_blank" rel="noreferrer" className={SECONDARY}>
                <Icon name="chat" className="size-[18px]" /> WhatsApp
              </a>
            ) : null}
            <button type="button" onClick={salvar} disabled={salvando} className={PRIMARY}>
              <Icon name="check" className="size-[18px]" /> {salvando ? "Salvando…" : "Salvar"}
            </button>
          </>
        }
      />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex min-w-0 flex-col gap-6">
          <Cartao titulo="O pedido">
            <div className="flex flex-wrap items-center gap-3">
              <StatusSelect kind="pedido" label="Etapa" value={p.etapa} onChange={(etapa) => set({ etapa: etapa as PedidoCompleto["etapa"] })} />
              <span className="text-[12.5px] text-[var(--ink-faint)]">Ao confirmar, o sinal e o restante entram no Caixa.</span>
            </div>
            <Campo label="Nome do pedido" dica="Se ficar vazio, usa o nome da primeira peça.">
              <input value={p.titulo} onChange={(e) => set({ titulo: e.target.value })} placeholder="Jogo de pratos para a Ana" className={INPUT} autoFocus={novo} />
            </Campo>
            <div className="grid gap-5 sm:grid-cols-2">
              <Campo label="Cliente">
                {clienteNovo ? (
                  <div className="flex flex-col gap-2">
                    <input value={clienteNovo.nome} onChange={(e) => setClienteNovo({ ...clienteNovo, nome: e.target.value })} placeholder="Nome" className={INPUT} />
                    <input value={clienteNovo.whatsapp} onChange={(e) => setClienteNovo({ ...clienteNovo, whatsapp: e.target.value })} placeholder="WhatsApp (47 99999-9999)" inputMode="tel" className={INPUT} />
                    <button type="button" onClick={() => setClienteNovo(null)} className="self-start text-[12.5px] text-[var(--ink-soft)] underline underline-offset-2">
                      Escolher um cliente da lista
                    </button>
                  </div>
                ) : (
                  <select
                    value={p.cliente?.id ?? ""}
                    onChange={(e) => {
                      if (e.target.value === "novo") {
                        setClienteNovo({ nome: "", whatsapp: "" });
                        setMexeu(true);
                        return;
                      }
                      const c = opcoes.clientes.find((x) => x.id === Number(e.target.value));
                      set({ cliente: c ? { id: c.id, nome: c.nome } : null });
                    }}
                    className={INPUT}
                  >
                    <option value="">Sem cliente</option>
                    <option value="novo">+ Cliente novo</option>
                    {opcoes.clientes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nome}
                      </option>
                    ))}
                  </select>
                )}
              </Campo>
              <Campo label="Chegou por">
                <Select value={p.canal} onChange={(canal) => set({ canal })} opcoes={CANAIS} vazio="—" />
              </Campo>
            </div>
          </Cartao>

          <Cartao
            titulo="Peças"
            acao={
              <button type="button" onClick={() => set({ itens: [...p.itens, { ...ITEM_VAZIO }] })} className={`${GHOST} -mr-3`}>
                <Icon name="add" className="size-[18px]" /> Peça
              </button>
            }
          >
            {p.itens.length ? null : <p className="text-[13.5px] text-[var(--ink-faint)]">Nenhuma peça ainda. Escolha do catálogo ou descreva uma peça sob medida.</p>}
            {p.itens.map((item, i) => (
              <div key={i} className="flex flex-col gap-3 rounded-xl border border-[var(--line)] p-4">
                <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
                  <Campo label="Do catálogo">
                    <select value={item.produto ?? ""} onChange={(e) => escolherProduto(i, e.target.value ? Number(e.target.value) : null)} className={INPUT}>
                      <option value="">Sob medida</option>
                      {opcoes.produtos.map((x) => (
                        <option key={x.id} value={x.id}>
                          {x.nome}
                        </option>
                      ))}
                    </select>
                  </Campo>
                  <Campo label="Madeira">
                    <select value={item.madeira ?? ""} onChange={(e) => setItem(i, { madeira: e.target.value ? Number(e.target.value) : null })} className={INPUT}>
                      <option value="">—</option>
                      {opcoes.madeiras.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.nome}
                        </option>
                      ))}
                    </select>
                  </Campo>
                  <button type="button" onClick={() => set({ itens: p.itens.filter((_, j) => j !== i) })} aria-label="Tirar a peça" className={`${GHOST} self-end`}>
                    <Icon name="close" className="size-[18px]" />
                  </button>
                </div>
                <Campo label="Descrição">
                  <input value={item.descricao} onChange={(e) => setItem(i, { descricao: e.target.value })} placeholder="Tábua 40 × 25 cm" className={INPUT} />
                </Campo>
                <div className="grid gap-3 sm:grid-cols-[120px_180px_minmax(0,1fr)]">
                  <Campo label="Quantidade">
                    <CampoNumero value={item.quantidade} min={1} onChange={(v) => setItem(i, { quantidade: Math.max(1, v ?? 1) })} />
                  </Campo>
                  <Campo label="Preço de cada">
                    <CampoReais value={item.precoUnitario} onChange={(v) => setItem(i, { precoUnitario: v ?? 0 })} />
                  </Campo>
                  <Campo label="Personalização">
                    <input value={item.personalizacao} onChange={(e) => setItem(i, { personalizacao: e.target.value })} placeholder="Gravar “Casa da Ana”" className={INPUT} />
                  </Campo>
                </div>
              </div>
            ))}
          </Cartao>

          <Cartao titulo="Pagamento e entrega">
            <div className="grid gap-5 sm:grid-cols-3">
              <Campo label="Desconto">
                <CampoReais value={p.desconto} onChange={(v) => set({ desconto: v ?? 0 })} />
              </Campo>
              <Campo label="Frete">
                <CampoReais value={p.frete} onChange={(v) => set({ frete: v ?? 0 })} />
              </Campo>
              <Campo label="Forma de pagamento">
                <Select value={p.formaPagamento} onChange={(formaPagamento) => set({ formaPagamento })} opcoes={FORMAS_PAGAMENTO} vazio="—" />
              </Campo>
              <Campo label="Sinal" dica={total ? `Metade: ${reais(Math.round(total / 2))}` : undefined}>
                <CampoReais value={p.sinal} onChange={(v) => set({ sinal: v ?? 0 })} />
              </Campo>
              <Campo label="Sinal pago em">
                <input type="date" value={p.sinalPagoEm ?? ""} onChange={(e) => set({ sinalPagoEm: e.target.value || null })} className={INPUT} />
              </Campo>
              <Campo label="Prazo de entrega">
                <input type="date" value={p.prazo ?? ""} onChange={(e) => set({ prazo: e.target.value || null })} className={INPUT} />
              </Campo>
              <Campo label="Entrega">
                <Select value={p.entrega} onChange={(entrega) => set({ entrega })} opcoes={ENTREGAS} vazio="—" />
              </Campo>
              <Campo label="Rastreio">
                <input value={p.rastreio} onChange={(e) => set({ rastreio: e.target.value })} className={INPUT} />
              </Campo>
              <Campo label="Entregue em">
                <input type="date" value={p.entregueEm ?? ""} onChange={(e) => set({ entregueEm: e.target.value || null, ...(e.target.value ? { etapa: "entregue" as const } : {}) })} className={INPUT} />
              </Campo>
            </div>
          </Cartao>

          <Cartao titulo="Notas">
            <textarea value={p.notas} onChange={(e) => set({ notas: e.target.value })} placeholder="Medidas, combinados, endereço de entrega…" className={TEXTAREA} />
          </Cartao>

          {!novo ? (
            <button type="button" onClick={apagar} className={`${GHOST} -ml-3 self-start text-[var(--late)]`}>
              <Icon name="delete" className="size-[18px]" /> Apagar pedido
            </button>
          ) : null}
        </div>

        <aside className="card flex flex-col gap-2 p-5 text-[14px] lg:sticky lg:top-6">
          <p className="mb-1 text-[12.5px] font-medium text-[var(--ink-soft)]">Valores</p>
          {p.itens.map((i, j) => (
            <div key={j} className="flex justify-between gap-3 text-[var(--ink-soft)]">
              <span className="truncate">
                {i.quantidade > 1 ? `${i.quantidade} × ` : ""}
                {i.descricao || "Peça"}
              </span>
              <span className="tabular-nums">{reais(i.quantidade * i.precoUnitario)}</span>
            </div>
          ))}
          {p.desconto ? (
            <div className="flex justify-between text-[var(--ink-soft)]">
              <span>Desconto</span>
              <span className="tabular-nums">− {reais(p.desconto)}</span>
            </div>
          ) : null}
          {p.frete ? (
            <div className="flex justify-between text-[var(--ink-soft)]">
              <span>Frete</span>
              <span className="tabular-nums">{reais(p.frete)}</span>
            </div>
          ) : null}
          <div className="mt-1 flex justify-between border-t border-[var(--line)] pt-3 text-[17px] font-medium">
            <span>Total</span>
            <span className="tabular-nums">{reais(total)}</span>
          </div>
          <div className="flex justify-between text-[var(--ink-soft)]">
            <span>Sinal{p.sinalPagoEm ? " (pago)" : ""}</span>
            <span className="tabular-nums">{reais(p.sinal)}</span>
          </div>
          <div className="flex justify-between text-[var(--ink-soft)]">
            <span>Na entrega</span>
            <span className="tabular-nums">{reais(restante)}</span>
          </div>
        </aside>
      </div>

      {mexeu ? (
        <div className="fixed inset-x-3 bottom-[calc(var(--acima-da-barra)+8px)] z-30 mx-auto flex max-w-md items-center justify-between gap-3 rounded-full bg-[var(--foreground)] py-2 pl-5 pr-2 text-[13.5px] text-[var(--background)] shadow-lg lg:bottom-6">
          Mudanças sem salvar
          <button type="button" onClick={salvar} disabled={salvando} className="h-9 rounded-full bg-[var(--background)] px-4 font-medium text-[var(--foreground)]">
            {salvando ? "Salvando…" : "Salvar"}
          </button>
        </div>
      ) : null}
    </main>
  );
}
