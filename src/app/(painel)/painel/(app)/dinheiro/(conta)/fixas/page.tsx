import type { Metadata } from "next";
import { Icone, type NomeIcone } from "@/painel/ui/dinheiro/icone";
import { Voltar } from "@/painel/ui/dinheiro/voltar";
import { PlaceTabs, PlaceTitleIcon } from "@/painel/ui/PlaceTabs";
import { BotaoLancar } from "@/painel/ui/dinheiro/lancar/botao-lancar";
import type { MoldeEdicao } from "@/painel/ui/dinheiro/lancar/contexto";
import { AcoesRecorrente } from "@/painel/ui/dinheiro/recorrentes/acoes";
import { listarCartoes, listarRecorrentes } from "@/painel/dinheiro/dados/leitura";
import { exigirUsuario } from "@/painel/dinheiro/dados/sessao";
import { formatarNumero, mesCurto, mesDeHoje } from "@/painel/dinheiro/lib/formato";
import { compararMeses, somarMeses } from "@/painel/dinheiro/motor";

export const metadata: Metadata = { title: "Contas fixas" };

type Linha = Awaited<ReturnType<typeof listarRecorrentes>>[number];

/** T24: recorrentes agrupados em receitas, contas fixas, débito e assinaturas por cartão. */
export default async function PaginaRecorrentes() {
  const usuario = await exigirUsuario();
  const mesAtual = mesDeHoje();
  const [recorrentes, cartoes] = await Promise.all([listarRecorrentes(usuario.id), listarCartoes(usuario.id)]);
  const ativos = recorrentes.filter((r) => !r.mesFim || compararMeses(r.mesFim, mesAtual) >= 0);
  const encerrados = recorrentes.filter((r) => r.mesFim && compararMeses(r.mesFim, mesAtual) < 0);

  const receitas = ativos.filter((r) => r.natureza === "receita");
  const naConta = ativos.filter((r) => r.forma === "fixa" || r.forma === "debito");
  const porCartao = cartoes
    .map((c) => ({ cartao: c, itens: ativos.filter((r) => r.cartaoId === c.id) }))
    .filter((g) => g.itens.length || !g.cartao.arquivado);
  const soma = (lista: Linha[]) => lista.reduce((s, r) => s + r.valor, 0);
  const totalCartoes = soma(porCartao.flatMap((g) => g.itens));

  return (
    <div className="px-5 md:px-8">
      <header className="pt-5 pb-5 md:pt-8">
        <div className="flex items-center gap-4">
          <PlaceTitleIcon otherwise={<Voltar padrao="/painel/dinheiro/dados" />} />
          <h1 className="titulo text-[2.5rem] leading-none md:text-[3.25rem]">Contas fixas</h1>
        </div>
        <p className="mt-2 text-[0.9375rem] text-cinza">O que se repete todo mês. Cadastre uma vez e o valor aparece em todos os meses.</p>
        <PlaceTabs className="mt-6" />
      </header>
      <div className="max-w-3xl">

      <dl className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 sm:gap-3">
        <Resumo rotulo="Saem da conta corrente" valor={soma(naConta)} icone="casa" escuro />
        <Resumo rotulo="Vão para o cartão" valor={totalCartoes} icone="cartao" />
        <Resumo rotulo="Entram (receitas)" valor={soma(receitas)} icone="salario" />
      </dl>

      <div className="mt-4 space-y-4 pb-6">
        <Secao
          titulo="Na conta corrente"
          descricao="Boleto, débito automático e Pix: saem da conta no próprio mês. Os marcados com Débito se repetem por um tempo e aparecem no bloco Débito."
          total={soma(naConta)}
          acao={<BotaoLancar pedido={{ tipo: "recorrente", forma: "fixa" }} rotulo="Nova conta" variante="secundario" />}
        >
          {naConta.length ? (
            <Lista itens={naConta} mesAtual={mesAtual} />
          ) : (
            <Vazio texto="Nenhuma conta fixa na conta corrente. Ex.: luz, internet, aluguel, DAS." />
          )}
        </Secao>

        <Secao
          titulo="No cartão de crédito"
          descricao="Assinaturas e cobranças mensais: entram na fatura e saem da conta quando ela é paga."
          total={totalCartoes}
          acao={
            <BotaoLancar
              pedido={{ tipo: "recorrente", forma: cartoes[0]?.id ?? "__novo" }}
              rotulo="Nova assinatura"
              variante="secundario"
            />
          }
        >
          {porCartao.some((g) => g.itens.length) ? (
            <div className="space-y-6">
              {porCartao
                .filter((g) => g.itens.length)
                .map((g) => (
                  <div key={g.cartao.id}>
                    <div className="flex items-baseline justify-between border-b border-linha pb-1.5 text-sm">
                      <h3 className="font-semibold">{g.cartao.nome}</h3>
                      <span className="numero text-grafite">{formatarNumero(soma(g.itens))}</span>
                    </div>
                    <Lista itens={g.itens} mesAtual={mesAtual} />
                  </div>
                ))}
            </div>
          ) : (
            <Vazio texto="Nenhuma assinatura no cartão. Ex.: streaming, nuvem, academia." />
          )}
        </Secao>

        <Secao
          titulo="Receitas"
          descricao="Salário e outras entradas que se repetem."
          total={soma(receitas)}
          acao={<BotaoLancar pedido={{ tipo: "recorrente" }} rotulo="Nova receita" variante="secundario" />}
        >
          {receitas.length ? <Lista itens={receitas} mesAtual={mesAtual} /> : <Vazio texto="Nenhuma receita fixa. Ex.: salário." />}
        </Secao>

        {encerrados.length ? (
          <details className="superficie p-5">
            <summary className="cursor-pointer font-medium">Encerradas ({encerrados.length})</summary>
            <div className="mt-2 text-grafite">
              <Lista itens={encerrados} mesAtual={mesAtual} />
            </div>
          </details>
        ) : null}
      </div>
      </div>
    </div>
  );
}

function Resumo({ rotulo, valor, icone, escuro = false }: { rotulo: string; valor: number; icone: NomeIcone; escuro?: boolean }) {
  return (
    // No celular, uma linha (ícone ao lado); a partir de 640 px, três cartões lado a lado (ícone em cima).
    <div className={`grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 p-4 sm:block ${escuro ? "bloco-saldo tema-floresta" : "superficie"}`}>
      <span className={`row-span-2 grid size-10 shrink-0 place-items-center rounded-[0.875rem] ${escuro ? "bg-[#f1fff3]/10" : "bg-verde-claro"}`}>
        <Icone nome={icone} />
      </span>
      <dt className="text-sm text-cinza sm:mt-3">{rotulo}</dt>
      <dd className="titulo numero mt-0.5 text-[1.375rem] sm:text-[1.5rem]">
        {formatarNumero(valor)}
        <span className="ml-1 text-sm font-normal text-cinza">/mês</span>
      </dd>
    </div>
  );
}

function Secao({
  titulo,
  descricao,
  total,
  acao,
  children,
}: {
  titulo: string;
  descricao: string;
  total: number;
  acao: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={`s-${titulo}`} className="superficie p-5 md:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-linha pb-3">
        <div>
          <h2 id={`s-${titulo}`} className="titulo text-[1.25rem]">
            {titulo} <span className="numero ml-2 text-base font-normal text-grafite">{formatarNumero(total)}/mês</span>
          </h2>
          <p className="text-sm text-grafite">{descricao}</p>
        </div>
        {acao}
      </div>
      <div className="mt-2">{children}</div>
    </section>
  );
}

function Lista({ itens, mesAtual }: { itens: Linha[]; mesAtual: string }) {
  return (
    <ul className="divide-y divide-linha">
      {itens.map((r) => (
        <LinhaRecorrente key={r.id} r={r} mesAtual={mesAtual} />
      ))}
    </ul>
  );
}

function Vazio({ texto }: { texto: string }) {
  return <p className="py-4 text-grafite">{texto}</p>;
}

function LinhaRecorrente({ r, mesAtual }: { r: Linha; mesAtual: string }) {
  const molde: MoldeEdicao = {
    id: r.id,
    natureza: r.natureza,
    descricao: r.descricao,
    valor: r.valor,
    forma: r.forma === "cartao" ? (r.cartaoId ?? undefined) : (r.forma ?? undefined),
    tipoReceita: r.tipoReceita ?? undefined,
    mesInicio: r.mesInicio,
    mesFim: r.mesFim ?? undefined,
    diaVencimento: r.diaVencimento,
    categoriaId: r.categoriaId,
  };
  const periodo = r.mesFim ? `${mesCurto(r.mesInicio)} a ${mesCurto(r.mesFim)}` : `desde ${mesCurto(r.mesInicio)}`;
  return (
    // Celular: nome e valor na primeira linha, ações embaixo. Computador: tudo numa linha.
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 py-3 md:grid-cols-[minmax(0,1fr)_auto_auto]">
      <div className="min-w-0">
        <p className="truncate font-medium">{r.descricao}</p>
        <p className="text-sm text-cinza">
          {r.forma === "debito" ? "Débito, " : ""}
          {periodo}
          {r.diaVencimento ? `, vence dia ${r.diaVencimento}` : ""}
        </p>
      </div>
      <p className="numero font-medium">{formatarNumero(r.valor)}</p>
      <div className="col-span-2 md:col-span-1">
        <AcoesRecorrente molde={molde} mesPadraoEncerrar={somarMeses(mesAtual, 1)} />
      </div>
    </li>
  );
}
