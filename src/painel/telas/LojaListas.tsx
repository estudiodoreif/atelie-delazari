"use client";

import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import Icon from "@/painel/ui/Icon";
import PageHeader, { GHOST, PRIMARY, SECONDARY } from "@/painel/ui/PageHeader";
import { useToast } from "@/painel/ui/Toasts";
import { emitChange } from "@/painel/ui/events";
import { Campo, CampoFoto, CampoNumero, INPUT, Opcao, TEXTAREA } from "@/painel/ui/campos";
import { Empty } from "@/painel/ui/ui";
import {
  apagarCategoria,
  apagarDepoimento,
  apagarMadeira,
  salvarCategoria,
  salvarDepoimento,
  salvarMadeira,
} from "@/painel/acoes";
import { conferir, textoDoErro } from "@/painel/aviso";
import { caixa, interna } from "@/lib/geometria";
import type { Enquadramento } from "@/lib/loja";

// As listas curtas da Loja: categorias, madeiras e depoimentos. Cada item é um cartão que se edita ali
// mesmo e se salva com o botão dele; o novo item nasce no topo, já aberto.

function useSalvar() {
  const toast = useToast();
  const router = useRouter();
  const [ocupado, setOcupado] = useState(false);
  const rodar = async (fazer: () => Promise<unknown>, ok: string) => {
    setOcupado(true);
    try {
      await fazer();
      emitChange();
      toast({ text: ok });
      router.refresh();
      return true;
    } catch (e) {
      toast({ text: textoDoErro(e, "Não foi possível salvar. Tente de novo."), tone: "error" });
      return false;
    } finally {
      setOcupado(false);
    }
  };
  return { ocupado, rodar };
}

function Acoes({ ocupado, onSalvar, onApagar, novo }: { ocupado: boolean; onSalvar: () => void; onApagar?: () => void; novo: boolean }) {
  return (
    <div className="flex items-center justify-between gap-2 pt-1">
      {onApagar && !novo ? (
        <button type="button" onClick={onApagar} className={`${GHOST} -ml-3 text-[var(--late)]`}>
          <Icon name="delete" className="size-[18px]" /> Apagar
        </button>
      ) : (
        <span />
      )}
      <button type="button" onClick={onSalvar} disabled={ocupado} className={PRIMARY}>
        <Icon name="check" className="size-[18px]" /> {ocupado ? "Salvando…" : novo ? "Criar" : "Salvar"}
      </button>
    </div>
  );
}

function Tela({ titulo, subtitulo, contagem, onNovo, rotuloNovo, children }: { titulo: string; subtitulo: string; contagem: number; onNovo: () => void; rotuloNovo: string; children: ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-[1200px] px-5 pb-20 sm:px-8">
      <PageHeader
        title={titulo}
        count={contagem}
        subtitle={subtitulo}
        actions={
          <button type="button" onClick={onNovo} className={SECONDARY}>
            <Icon name="add" className="size-[18px]" /> {rotuloNovo}
          </button>
        }
      />
      {children}
    </main>
  );
}

// ——— Categorias

type Categoria = { id: number; nome: string; foto: string; ordem: number; ativa: boolean; enquadramento: unknown; produtos: number };

/** O card de categoria como o site desenha, com o mesmo enquadramento (src/lib/geometria.ts). */
function CardCategoria({ nome, foto, enquadramento }: { nome: string; foto: string; enquadramento: Enquadramento | null }) {
  return (
    <div className="@container relative h-[260px] w-full overflow-clip rounded-xl bg-[rgba(234,234,234,0.4)]">
      {foto ? (
        <div className="absolute -translate-x-1/2 -translate-y-1/2" style={caixa(enquadramento)}>
          {enquadramento?.giro ? (
            <div className="flex h-full w-full items-center justify-center">
              <div className="relative shrink-0" style={interna(enquadramento.giro)}>
                <img src={foto} alt="" className="absolute inset-0 size-full max-w-none object-cover" />
              </div>
            </div>
          ) : (
            <img src={foto} alt="" className="absolute inset-0 size-full max-w-none object-cover" />
          )}
        </div>
      ) : null}
      <p className="relative px-4 py-3 font-[family-name:var(--font-rockwell-condensed)] text-xl tracking-[2px] text-black">{nome || "NOME"}</p>
    </div>
  );
}

function ItemCategoria({ c, onFim }: { c: Categoria & { novo?: boolean }; onFim?: () => void }) {
  const [nome, setNome] = useState(c.nome);
  const [ordem, setOrdem] = useState<number | null>(c.ordem);
  const [ativa, setAtiva] = useState(c.ativa);
  const [foto, setFoto] = useState<{ id: number | null; url: string }>({ id: null, url: c.foto });
  const { ocupado, rodar } = useSalvar();
  const salvar = () =>
    rodar(
      () => salvarCategoria(c.novo ? null : c.id, { nome: nome.trim().toUpperCase(), ordem: ordem ?? 0, ativa, ...(foto.id ? { foto: foto.id } : {}) }),
      c.novo ? "Categoria criada" : "Categoria salva",
    ).then((ok) => ok && onFim?.());
  const apagar = () => window.confirm(`Apagar a categoria ${c.nome}?`) && rodar(() => conferir(apagarCategoria(c.id)), "Categoria apagada");
  return (
    <div className="card grid gap-5 p-5 sm:grid-cols-[200px_minmax(0,1fr)]">
      <CardCategoria nome={nome.toUpperCase()} foto={foto.url} enquadramento={(c.enquadramento as Enquadramento | null) ?? null} />
      <div className="flex flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_110px]">
          <Campo label="Nome">
            <input value={nome} onChange={(e) => setNome(e.target.value)} className={`${INPUT} uppercase`} />
          </Campo>
          <Campo label="Ordem">
            <CampoNumero value={ordem} onChange={setOrdem} />
          </Campo>
        </div>
        <Campo label="Foto do card" dica={c.enquadramento ? "O enquadramento desta foto foi ajustado à mão: trocar a foto pode tirá-la do lugar. Fale com o estúdio." : undefined}>
          <div className="max-w-[180px]">
            <CampoFoto alt={nome} url={foto.url} onChange={(f) => setFoto({ id: f?.id ?? null, url: f?.url ?? "" })} />
          </div>
        </Campo>
        <Opcao checked={ativa} onChange={setAtiva} label="Aparece no site" dica={`${c.produtos} produto(s) nesta categoria.`} />
        <Acoes novo={Boolean(c.novo)} ocupado={ocupado} onSalvar={salvar} onApagar={apagar} />
      </div>
    </div>
  );
}

export function CategoriasTela({ categorias }: { categorias: Categoria[] }) {
  const [novo, setNovo] = useState(false);
  return (
    <Tela titulo="Categorias" contagem={categorias.length} subtitulo="A vitrine “Navegue por categorias” e a classificação dos produtos." onNovo={() => setNovo(true)} rotuloNovo="Nova categoria">
      <div className="flex flex-col gap-4">
        {novo ? <ItemCategoria c={{ id: 0, nome: "", foto: "", ordem: categorias.length + 1, ativa: true, enquadramento: null, produtos: 0, novo: true }} onFim={() => setNovo(false)} /> : null}
        {categorias.map((c) => (
          <ItemCategoria key={c.id} c={c} />
        ))}
      </div>
    </Tela>
  );
}

// ——— Madeiras

type Madeira = { id: number; nome: string; frase: string; tom: string; descricao: string; ordem: number; ativa: boolean; produtos: number };

function ItemMadeira({ m, onFim }: { m: Madeira & { novo?: boolean }; onFim?: () => void }) {
  const [d, setD] = useState(m);
  const set = (p: Partial<Madeira>) => setD((a) => ({ ...a, ...p }));
  const { ocupado, rodar } = useSalvar();
  const salvar = () =>
    rodar(
      () => salvarMadeira(m.novo ? null : m.id, { nome: d.nome.trim(), frase: d.frase.trim() || `madeira ${d.nome.trim().toLowerCase()}`, tom: d.tom, descricao: d.descricao, ordem: d.ordem, ativa: d.ativa }),
      m.novo ? "Madeira criada" : "Madeira salva",
    ).then((ok) => ok && onFim?.());
  const apagar = () => window.confirm(`Apagar a madeira ${m.nome}?`) && rodar(() => conferir(apagarMadeira(m.id)), "Madeira apagada");
  return (
    <div className="card flex flex-col gap-4 p-5">
      <div className="flex items-center gap-4">
        <label className="relative size-14 flex-none cursor-pointer overflow-hidden rounded-full ring-1 ring-black/10" style={{ backgroundColor: d.tom || "#ccc" }} title="Trocar o tom">
          <input type="color" value={d.tom || "#cccccc"} onChange={(e) => set({ tom: e.target.value })} className="absolute inset-0 cursor-pointer opacity-0" aria-label="Tom da madeira" />
        </label>
        <div className="grid flex-1 gap-4 sm:grid-cols-2">
          <Campo label="Nome">
            <input value={d.nome} onChange={(e) => set({ nome: e.target.value })} placeholder="Nogueira" className={INPUT} />
          </Campo>
          <Campo label="Como entra na frase do card">
            <input value={d.frase} onChange={(e) => set({ frase: e.target.value })} placeholder="madeira de nogueira" className={INPUT} />
          </Campo>
        </div>
      </div>
      <Campo label="Descrição">
        <textarea value={d.descricao} onChange={(e) => set({ descricao: e.target.value })} placeholder="De onde vem, como é o veio, para que peças serve." className={`${TEXTAREA} min-h-16`} />
      </Campo>
      <Opcao checked={d.ativa} onChange={(ativa) => set({ ativa })} label="Ativa" dica={`${m.produtos} produto(s) nesta madeira.`} />
      <Acoes novo={Boolean(m.novo)} ocupado={ocupado} onSalvar={salvar} onApagar={apagar} />
    </div>
  );
}

export function MadeirasTela({ madeiras }: { madeiras: Madeira[] }) {
  const [novo, setNovo] = useState(false);
  return (
    <Tela titulo="Madeiras" contagem={madeiras.length} subtitulo="Os tons do ateliê. Cada produto escolhe a madeira da foto e, se quiser, outras." onNovo={() => setNovo(true)} rotuloNovo="Nova madeira">
      <div className="grid gap-4 lg:grid-cols-2">
        {novo ? <ItemMadeira m={{ id: 0, nome: "", frase: "", tom: "#c9924f", descricao: "", ordem: madeiras.length + 1, ativa: true, produtos: 0, novo: true }} onFim={() => setNovo(false)} /> : null}
        {madeiras.map((m) => (
          <ItemMadeira key={m.id} m={m} />
        ))}
      </div>
    </Tela>
  );
}

// ——— Depoimentos

type Depoimento = { id: number; nome: string; texto: string; estrelas: number; ordem: number; ativo: boolean };

function ItemDepoimento({ d: inicial, onFim }: { d: Depoimento & { novo?: boolean }; onFim?: () => void }) {
  const [d, setD] = useState(inicial);
  const set = (p: Partial<Depoimento>) => setD((a) => ({ ...a, ...p }));
  const { ocupado, rodar } = useSalvar();
  const salvar = () =>
    rodar(() => salvarDepoimento(inicial.novo ? null : inicial.id, { nome: d.nome.trim(), texto: d.texto.trim(), estrelas: d.estrelas, ordem: d.ordem, ativo: d.ativo }), inicial.novo ? "Depoimento criado" : "Depoimento salvo").then(
      (ok) => ok && onFim?.(),
    );
  const apagar = () => window.confirm(`Apagar o depoimento de ${inicial.nome}?`) && rodar(() => apagarDepoimento(inicial.id), "Depoimento apagado");
  return (
    <div className="card flex flex-col gap-4 p-5">
      <Campo label="Nome">
        <input value={d.nome} onChange={(e) => set({ nome: e.target.value })} className={INPUT} />
      </Campo>
      <Campo label="Depoimento">
        <textarea value={d.texto} onChange={(e) => set({ texto: e.target.value })} className={TEXTAREA} />
      </Campo>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <span className="flex items-center gap-1" role="radiogroup" aria-label="Estrelas">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" role="radio" aria-checked={d.estrelas === n} aria-label={`${n} estrela(s)`} onClick={() => set({ estrelas: n })} className="p-0.5">
              <svg viewBox="0 0 24 24" className={`size-6 ${n <= d.estrelas ? "fill-[var(--foreground)]" : "fill-[var(--pill-hover)]"}`} aria-hidden="true">
                <path d="m12 2.6 2.9 6.2 6.7.7-5 4.6 1.4 6.7L12 17.4l-6 3.4 1.4-6.7-5-4.6 6.7-.7Z" />
              </svg>
            </button>
          ))}
        </span>
        <Opcao checked={d.ativo} onChange={(ativo) => set({ ativo })} label="No site" />
      </div>
      <Acoes novo={Boolean(inicial.novo)} ocupado={ocupado} onSalvar={salvar} onApagar={apagar} />
    </div>
  );
}

export function DepoimentosTela({ depoimentos }: { depoimentos: Depoimento[] }) {
  const [novo, setNovo] = useState(false);
  return (
    <Tela titulo="Depoimentos" contagem={depoimentos.length} subtitulo="O que os clientes dizem, na seção “Para ver e se inspirar”." onNovo={() => setNovo(true)} rotuloNovo="Novo depoimento">
      <div className="grid gap-4 lg:grid-cols-2">
        {novo ? <ItemDepoimento d={{ id: 0, nome: "", texto: "", estrelas: 5, ordem: depoimentos.length + 1, ativo: true, novo: true }} onFim={() => setNovo(false)} /> : null}
        {depoimentos.map((d) => (
          <ItemDepoimento key={d.id} d={d} />
        ))}
        {!depoimentos.length && !novo ? <Empty>Nenhum depoimento ainda.</Empty> : null}
      </div>
    </Tela>
  );
}
