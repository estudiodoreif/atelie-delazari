"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import Icon from "@/painel/ui/Icon";
import PageHeader, { BUSCA, chip } from "@/painel/ui/PageHeader";
import { Empty } from "@/painel/ui/ui";
import { ORIGENS_CLIENTE, rotulo } from "@/painel/opcoes";
import { confere, linkWhatsapp, reais } from "@/painel/formato";
import type { ClienteLinha } from "@/painel/types";

// Quem compra do ateliê: contato, de onde veio, quantos pedidos e quanto já levou (pedidos entregues).

type Filtro = "ativos" | "compraram" | "inativos";
const FILTROS: { value: Filtro; label: string }[] = [
  { value: "ativos", label: "Ativos" },
  { value: "compraram", label: "Já compraram" },
  { value: "inativos", label: "Inativos" },
];

export default function ClientesTela({ clientes }: { clientes: ClienteLinha[] }) {
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState<Filtro>("ativos");
  const lista = useMemo(
    () =>
      clientes.filter(
        (c) =>
          confere(busca, c.nome, c.cidade, c.whatsapp, c.email) &&
          (filtro === "inativos" ? !c.ativo : c.ativo) &&
          (filtro !== "compraram" || c.gasto > 0),
      ),
    [clientes, busca, filtro],
  );
  const ativos = clientes.filter((c) => c.ativo).length;

  return (
    <main className="mx-auto w-full max-w-[1200px] px-5 pb-20 sm:px-8">
      <PageHeader title="Clientes" count={ativos} subtitle="Quem já falou com o ateliê, com os pedidos de cada um." />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <label className="relative flex min-w-[220px] flex-1 items-center sm:max-w-xs">
          <Icon name="search" className="pointer-events-none absolute left-2.5 size-[18px] text-[var(--ink-faint)]" />
          <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar nome, cidade, telefone" aria-label="Buscar clientes" className={BUSCA} />
        </label>
        {FILTROS.map((f) => (
          <button key={f.value} type="button" onClick={() => setFiltro(f.value)} className={chip(filtro === f.value)}>
            {f.label}
          </button>
        ))}
      </div>
      {!clientes.length ? (
        <Empty>
          Nenhum cliente ainda. Eles entram aqui quando você anota um pedido, ou em <Link href="/painel/clientes/novo" className="underline underline-offset-2">Novo cliente</Link>.
        </Empty>
      ) : !lista.length ? (
        <Empty>Ninguém com esses filtros.</Empty>
      ) : (
        <div data-tour="clientes-lista" className="card divide-y divide-[var(--line)] overflow-hidden">
          {lista.map((c) => {
            const zap = linkWhatsapp(c.whatsapp);
            return (
              <div key={c.id} className="flex items-center gap-3 px-4 py-3 hover:bg-[var(--hover)]">
                <Link href={`/painel/clientes/${c.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                  <span className="flex size-9 flex-none items-center justify-center rounded-full bg-[var(--pill)] text-[13px] font-medium text-[var(--ink-soft)]">
                    {c.nome
                      .split(/\s+/)
                      .slice(0, 2)
                      .map((p) => p[0])
                      .join("")
                      .toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-medium">{c.nome}</span>
                    <span className="block truncate text-[12px] text-[var(--ink-faint)]">{[c.cidade && `${c.cidade}${c.uf ? `/${c.uf}` : ""}`, c.origem && `veio por ${rotulo(ORIGENS_CLIENTE, c.origem)}`].filter(Boolean).join(" · ")}</span>
                  </span>
                  <span className="hidden w-24 flex-none text-right text-[12.5px] text-[var(--ink-soft)] sm:block">{c.pedidos ? `${c.pedidos} pedido${c.pedidos > 1 ? "s" : ""}` : "—"}</span>
                  <span className="w-24 flex-none text-right text-[13.5px] tabular-nums">{c.gasto ? reais(c.gasto) : ""}</span>
                </Link>
                {zap ? (
                  <a href={zap} target="_blank" rel="noreferrer" aria-label={`Abrir o WhatsApp de ${c.nome}`} title="WhatsApp" className="flex size-8 flex-none items-center justify-center rounded-full text-[var(--ink-soft)] hover:bg-[var(--pill)] hover:text-[var(--foreground)]">
                    <Icon name="chat" className="size-[18px]" />
                  </a>
                ) : (
                  <span className="size-8 flex-none" />
                )}
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
}
