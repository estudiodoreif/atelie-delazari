import Link from "next/link";
import Icon from "@/painel/ui/Icon";
import { StatusPill } from "@/painel/ui/StatusDot";
import { Block, Empty, More, Tile, plural } from "@/painel/ui/ui";
import { PAINEL } from "@/painel/painel.config";
import { ETAPAS_EM_ANDAMENTO } from "@/painel/opcoes";
import { atrasado, diaCurto, hoje, reais } from "@/painel/formato";
import type { AReceber } from "@/painel/financas-do-atelie";
import PrimeirosPassos from "@/painel/guia/PrimeirosPassos";
import type { EstadoDosPassos } from "@/painel/guia/acoes";
import type { PedidoCard, ProdutoLinha } from "@/painel/types";

// A primeira tela: o que pede atenção hoje. Pedidos para entregar (os atrasados primeiro), contatos
// esperando resposta, dinheiro a receber e peças esgotadas na loja. Só leitura; cada item leva à sua tela.

function LinhaPedido({ p }: { p: PedidoCard }) {
  const late = atrasado(p.prazo);
  return (
    <Link href={`/painel/pedidos/${p.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-[var(--hover)]">
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14px] font-medium">
          <span className="mr-1.5 text-[12px] tabular-nums text-[var(--ink-faint)]">#{p.numero}</span>
          {p.titulo}
        </span>
        <span className="block truncate text-[12px] text-[var(--ink-faint)]">{p.cliente?.nome ?? "Sem cliente"}</span>
      </span>
      <StatusPill status={p.etapa} kind="pedido" />
      <span className={`w-16 flex-none text-right text-[12.5px] tabular-nums ${late ? "font-medium text-[var(--late)]" : "text-[var(--ink-soft)]"}`}>{p.prazo ? diaCurto(p.prazo) : "—"}</span>
    </Link>
  );
}

export default function HojeTela({ nome, pedidos, aReceber, produtos, passos }: { nome: string; pedidos: PedidoCard[]; aReceber: AReceber[]; produtos: ProdutoLinha[]; passos: EstadoDosPassos }) {
  const dia = hoje();
  const andamento = pedidos.filter((p) => ETAPAS_EM_ANDAMENTO.includes(p.etapa));
  const atrasados = andamento.filter((p) => atrasado(p.prazo));
  const entregar = [...andamento].sort((a, b) => (a.prazo ?? "9999").localeCompare(b.prazo ?? "9999"));
  const contatos = pedidos.filter((p) => p.etapa === "novo" || p.etapa === "orcamento").sort((a, b) => b.numero - a.numero);
  const receber = aReceber;
  const receberAtrasado = receber.filter((l) => atrasado(l.vencimento));
  const esgotados = produtos.filter((p) => p.publicado && p.situacao === "esgotado");
  const primeiroNome = nome.split(" ")[0];
  const quando = new Date(`${dia}T12:00:00`).toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });

  return (
    <main className="mx-auto w-full max-w-[1200px] px-5 pb-20 sm:px-8">
      <header className="pb-8 pt-8 sm:pt-12">
        <p className="text-[13px] capitalize text-[var(--ink-soft)]">{quando}</p>
        <h1 className="serif mt-1 text-[40px] leading-none sm:text-[52px]">Olá, {primeiroNome}</h1>
        <p className="mt-3 text-[14px] text-[var(--ink-soft)]">
          {atrasados.length
            ? `${plural(atrasados.length, "pedido atrasado", "pedidos atrasados")}. Comece por ele${atrasados.length > 1 ? "s" : ""}.`
            : andamento.length
              ? `${plural(andamento.length, "pedido", "pedidos")} na bancada, nenhum atrasado.`
              : `Nenhum pedido na bancada. Que tal postar uma peça nova da ${PAINEL.marca.nome}?`}
        </p>
      </header>

      <PrimeirosPassos estado={passos} produtos={produtos} />

      <div data-tour="hoje-numeros" className="mb-10 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile label="Na bancada" icon="view_kanban" value={andamento.length} note={andamento.length ? `${reais(andamento.reduce((s, p) => s + p.total, 0))} a entregar` : "Nenhum em andamento"} href="/painel/pedidos" />
        <Tile label="Atrasados" icon="schedule" value={atrasados.length} alert={atrasados.length > 0} note={atrasados.length ? "Passaram do prazo" : "Tudo no prazo"} href="/painel/pedidos" />
        <Tile label="A receber" icon="account_balance_wallet" value={reais(receber.reduce((s, l) => s + l.valor, 0))} alert={receberAtrasado.length > 0} note={receberAtrasado.length ? `${reais(receberAtrasado.reduce((s, l) => s + l.valor, 0))} atrasado` : "Nada atrasado"} href="/painel/dinheiro/pj" />
        <Tile label="Esgotados" icon="sell" value={esgotados.length} note={esgotados.length ? "No site com “avise-me”" : "Tudo disponível"} href="/painel/loja" />
      </div>

      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Block title="Na bancada, por prazo" action={<More href="/painel/pedidos">Quadro</More>}>
          {entregar.length ? (
            <div className="card divide-y divide-[var(--line)] overflow-hidden">
              {entregar.map((p) => (
                <LinhaPedido key={p.id} p={p} />
              ))}
            </div>
          ) : (
            <Empty>Nenhum pedido confirmado em andamento.</Empty>
          )}
        </Block>

        <div className="flex flex-col gap-8">
          <Block title="Esperando resposta" action={<More href="/painel/pedidos/lista">Lista</More>}>
            {contatos.length ? (
              <div className="card divide-y divide-[var(--line)] overflow-hidden">
                {contatos.slice(0, 6).map((p) => (
                  <LinhaPedido key={p.id} p={p} />
                ))}
              </div>
            ) : (
              <Empty>
                Nenhum contato esperando.{" "}
                <Link href="/painel/pedidos/novo" className="underline underline-offset-2">
                  Anotar um pedido
                </Link>
              </Empty>
            )}
          </Block>

          {receber.length ? (
            <Block title="A receber" action={<More href="/painel/dinheiro/pj">Finanças</More>}>
              <div className="card divide-y divide-[var(--line)] overflow-hidden">
                {receber.slice(0, 5).map((l) => (
                  <Link key={l.id} href={`/painel/pedidos/${l.pedidoId}`} className="flex items-center gap-3 px-4 py-2.5 hover:bg-[var(--hover)]">
                    <span className={`w-14 flex-none text-[12.5px] tabular-nums ${atrasado(l.vencimento) ? "font-medium text-[var(--late)]" : "text-[var(--ink-faint)]"}`}>{diaCurto(l.vencimento)}</span>
                    <span className="min-w-0 flex-1 truncate text-[14px]">{l.descricao}</span>
                    <span className="text-[13.5px] tabular-nums">{reais(l.valor)}</span>
                  </Link>
                ))}
              </div>
            </Block>
          ) : null}

          {esgotados.length ? (
            <Block title="Esgotados na loja" action={<More href="/painel/loja">Produtos</More>}>
              <div className="card divide-y divide-[var(--line)] overflow-hidden">
                {esgotados.map((p) => (
                  <Link key={p.id} href={`/painel/loja/${p.id}`} className="flex items-center gap-3 px-4 py-2.5 hover:bg-[var(--hover)]">
                    {p.foto ? <img src={p.foto} alt="" className="size-8 flex-none rounded-md object-cover" /> : <Icon name="sell" className="size-5" />}
                    <span className="min-w-0 flex-1 truncate text-[14px]">{p.nome}</span>
                    <span className="text-[12px] text-[var(--ink-faint)]">Repor?</span>
                  </Link>
                ))}
              </div>
            </Block>
          ) : null}
        </div>
      </div>
    </main>
  );
}
