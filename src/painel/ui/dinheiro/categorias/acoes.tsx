"use client";

import { Eye, EyeOff, Pencil } from "@/painel/ui/dinheiro/simbolos";
import { useState, useTransition } from "react";
import { useAvisar } from "@/painel/ui/dinheiro/avisos";
import { iconeDaCategoria, QuadradoIcone } from "@/painel/ui/dinheiro/icone";
import { Botao, BotaoAcao, Campo } from "@/painel/ui/dinheiro/ui";
import { alternarCategoriaOculta, alternarLadoDaCategoria, categorizarAutomaticamente, categorizarDescricao, criarCategoria, renomearCategoria } from "@/painel/dinheiro/dados/acoes-categorias";
import { formatarNumero } from "@/painel/dinheiro/lib/formato";

type Categoria = { id: string; nome: string; cor: number | null; oculta: boolean; lado: "casa" | "atelie" };

export function LinhaCategoria({ categoria, gasto }: { categoria: Categoria; gasto: number }) {
  const avisar = useAvisar();
  const [editando, setEditando] = useState(false);
  const [nome, setNome] = useState(categoria.nome);
  const [erro, setErro] = useState<string>();
  const [pendente, iniciar] = useTransition();

  if (editando) {
    return (
      <li className="py-3">
        <form
          className="flex items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            iniciar(async () => {
              const r = await renomearCategoria({ id: categoria.id, nome });
              if (!r.ok) return setErro(r.campos?.nome ?? r.erro);
              setEditando(false);
              avisar({ texto: "Categoria renomeada." });
            });
          }}
        >
          <Campo id={`cat-${categoria.id}`} rotulo="Nome" value={nome} onChange={(e) => setNome(e.target.value)} erro={erro} className="flex-1" autoFocus />
          <Botao type="submit" carregando={pendente}>
            Salvar
          </Botao>
          <Botao type="button" variante="secundario" onClick={() => setEditando(false)}>
            Cancelar
          </Botao>
        </form>
      </li>
    );
  }

  return (
    <li className="flex items-center gap-2.5 py-2.5 md:gap-3">
      <QuadradoIcone nome={iconeDaCategoria(categoria.nome)} />
      {/* No celular, o gasto fica embaixo do nome: ao lado, ele cortava os nomes longos. */}
      <span className="flex min-w-0 flex-1 flex-col sm:flex-row sm:items-center sm:gap-3">
        <span className={`min-w-0 truncate sm:flex-1 ${categoria.oculta ? "text-cinza" : ""}`}>{categoria.nome}</span>
        {gasto ? <span className="numero text-[0.8125rem] text-cinza sm:text-sm sm:text-grafite">{formatarNumero(gasto)}</span> : null}
      </span>
      {/* Do ateliê ou da casa: um toque troca. Ensina a separar os dois lados do mesmo dinheiro. */}
      <button
        type="button"
        disabled={pendente}
        title={categoria.lado === "atelie" ? "É do ateliê. Tocar passa para a casa." : "É da casa. Tocar passa para o ateliê."}
        aria-label={`${categoria.nome}: ${categoria.lado === "atelie" ? "do ateliê" : "da casa"}. Trocar`}
        onClick={() =>
          iniciar(async () => {
            const r = await alternarLadoDaCategoria({ id: categoria.id });
            if (!r.ok) avisar({ texto: r.erro, tipo: "erro" });
          })
        }
        className={`shrink-0 rounded-full px-2.5 py-1 text-[0.75rem] font-semibold ring-1 transition-colors ${
          categoria.lado === "atelie" ? "bg-tinta text-papel ring-tinta" : "bg-transparent text-cinza ring-linha hover:text-tinta"
        }`}
      >
        {categoria.lado === "atelie" ? "Ateliê" : "Casa"}
      </button>
      {/* No celular, só os ícones (com o nome para leitores de tela). */}
      <BotaoAcao icone={Pencil} rotuloCurto onClick={() => setEditando(true)} aria-label={`Renomear ${categoria.nome}`}>
        Renomear
      </BotaoAcao>
      {categoria.nome !== "Outros" ? (
        <BotaoAcao
          icone={categoria.oculta ? Eye : EyeOff}
          rotuloCurto
          aria-label={`${categoria.oculta ? "Mostrar" : "Esconder"} ${categoria.nome}`}
          carregando={pendente}
          onClick={() =>
            iniciar(async () => {
              const r = await alternarCategoriaOculta({ id: categoria.id });
              if (!r.ok) avisar({ texto: r.erro, tipo: "erro" });
            })
          }
        >
          {categoria.oculta ? "Mostrar" : "Esconder"}
        </BotaoAcao>
      ) : null}
    </li>
  );
}

export function NovaCategoria() {
  const avisar = useAvisar();
  const [nome, setNome] = useState("");
  const [erro, setErro] = useState<string>();
  const [pendente, iniciar] = useTransition();
  return (
    <form
      className="mt-4 flex items-end gap-2"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        iniciar(async () => {
          const r = await criarCategoria({ nome });
          if (!r.ok) return setErro(r.campos?.nome ?? r.erro);
          setNome("");
          setErro(undefined);
          avisar({ texto: `Categoria ${r.dados.nome} criada.` });
        });
      }}
    >
      <Campo id="nova-categoria" rotulo="Nova categoria" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Viagens" erro={erro} className="flex-1" />
      <Botao type="submit" variante="secundario" carregando={pendente}>
        Criar
      </Botao>
    </form>
  );
}

export function LinhaSemCategoria({ grupo, opcoes }: { grupo: { descricao: string; quantidade: number; total: number }; opcoes: { id: string; nome: string }[] }) {
  const avisar = useAvisar();
  const [pendente, iniciar] = useTransition();
  return (
    <li className="flex flex-wrap items-center gap-3 py-2.5">
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{grupo.descricao}</span>
        <span className="block text-sm text-cinza">
          {grupo.quantidade} {grupo.quantidade === 1 ? "lançamento" : "lançamentos"}
          {grupo.total ? `, ${formatarNumero(grupo.total)}` : ""}
        </span>
      </span>
      <label className="sr-only" htmlFor={`sem-${grupo.descricao}`}>
        Categoria para {grupo.descricao}
      </label>
      <select
        id={`sem-${grupo.descricao}`}
        defaultValue=""
        disabled={pendente}
        onChange={(e) => {
          const categoriaId = e.target.value;
          if (!categoriaId) return;
          iniciar(async () => {
            const r = await categorizarDescricao({ descricao: grupo.descricao, categoriaId });
            if (!r.ok) return avisar({ texto: r.erro, tipo: "erro" });
            avisar({ texto: `${grupo.descricao}: ${r.dados.itens} ${r.dados.itens === 1 ? "item categorizado" : "itens categorizados"}.` });
          });
        }}
        className="min-h-10 border border-campo bg-papel px-3 text-base hover:border-tinta focus:border-tinta rounded-[var(--raio)]"
      >
        <option value="">Escolher…</option>
        {opcoes.map((c) => (
          <option key={c.id} value={c.id}>
            {c.nome}
          </option>
        ))}
      </select>
    </li>
  );
}

export function CategorizarAutomatico() {
  const avisar = useAvisar();
  const [pendente, iniciar] = useTransition();
  return (
    <Botao
      variante="secundario"
      className="min-h-9 px-4 text-sm"
      carregando={pendente}
      onClick={() =>
        iniciar(async () => {
          const r = await categorizarAutomaticamente();
          if (!r.ok) return avisar({ texto: r.erro, tipo: "erro" });
          avisar({ texto: r.dados.itens ? `${r.dados.itens} itens categorizados pelas palavras da descrição.` : "Nenhuma sugestão nova. Escolha à mão os que sobraram." });
        })
      }
    >
      Sugerir automaticamente
    </Botao>
  );
}
