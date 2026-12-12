"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { Icone } from "@/painel/ui/dinheiro/icone";
import { Botao, Campo } from "@/painel/ui/dinheiro/ui";
import { comecarSoComSaldo, configurarPorExtrato, type PropostaConfirmada } from "@/painel/dinheiro/dados/acoes-extrato";
import { BANCOS, ehErro, ehPedidoDeMapeamento, lerExtrato, montarProposta, type Extrato, type IdBanco, type PedidoDeMapeamento, type Proposta } from "@/painel/dinheiro/lib/extrato";
import { formatarReais, nomeDoMes } from "@/painel/dinheiro/lib/formato";
import { INICIO_APP } from "@/painel/dinheiro/lib/rotas";
import { ListaRevisao, somaMarcada, ValorEmLinha, type ItemEditavel } from "./revisao";
import { Destaque, Dica, Palco, SeloSeguro, Tela } from "./visual";

/**
 * Onboarding do Planej (docs/importacao-extrato.md e docs/planej-visao.md): uma tarefa por tela. A pessoa diz o
 * banco, exporta o extrato dos últimos 90 dias, envia o arquivo, revisa o que o app encontrou em cinco blocos e
 * cria o Planej. O arquivo é lido aqui, no aparelho (src/lib/extrato); o servidor recebe só a revisão confirmada.
 * Quem não consegue exportar começa só com o saldo.
 */

type Etapa =
  | "comoFunciona"
  | "banco"
  | "exportar"
  | "enviar"
  | "lendo"
  | "mapear"
  | "aviso"
  | "erro"
  | "saldo"
  | "entradas"
  | "fixas"
  | "cartoes"
  | "diaADia"
  | "pronto"
  | "soSaldo";

type ErroArquivo = "formato" | "vazio" | "grande";

const ILUS = (nome: string) => `/ilustracoes/${nome}.webp`;

/** Onde fica a exportação em cada app de banco. Os menus mudam; o texto fala do caminho, não de botões exatos. */
const COMO_EXPORTAR: Record<IdBanco | "outro", string[]> = {
  nubank: ["No app do Nubank, toque em Conta e depois no ícone de extrato.", "Escolha o período dos últimos 90 dias.", "Exporte em OFX (ou CSV) e salve o arquivo."],
  itau: ["No app ou no site do Itaú, abra Extrato da conta corrente.", "Filtre os últimos 90 dias.", "Use Salvar ou Exportar e escolha OFX (ou CSV)."],
  inter: ["No app do Inter, abra Extrato.", "Toque em Exportar e escolha os últimos 90 dias.", "Prefira o formato OFX; o CSV também serve."],
  bradesco: ["No site do Bradesco, abra Saldos e extratos.", "Escolha os últimos 90 dias.", "Salve em OFX (Money) ou CSV."],
  bb: ["No app ou no site do BB, abra Extrato da conta.", "Escolha os últimos 90 dias.", "Salve em OFX (ou CSV)."],
  caixa: ["No Internet Banking da Caixa, abra Extrato.", "Escolha os últimos 90 dias.", "Salve em OFX (ou CSV)."],
  santander: ["No site do Santander, abra Conta corrente e depois Extrato.", "Escolha os últimos 90 dias.", "Exporte em OFX (ou CSV)."],
  c6: ["No app do C6, abra Extrato.", "Escolha os últimos 90 dias.", "Exporte em OFX (ou CSV)."],
  outro: ["No app ou no site do seu banco, abra o extrato da conta corrente.", "Escolha os últimos 90 dias.", "Procure Exportar ou Salvar e escolha OFX (ou CSV)."],
};

export function Onboarding({ nome, hoje }: { nome: string; hoje: string }) {
  const router = useRouter();
  const [etapa, setEtapa] = useState<Etapa>("comoFunciona");
  const [banco, setBanco] = useState<IdBanco | "outro" | null>(null);
  const [erroArquivo, setErroArquivo] = useState<ErroArquivo>("formato");
  const [pedido, setPedido] = useState<{ bytes: Uint8Array; pedido: PedidoDeMapeamento } | null>(null);
  const [proposta, setProposta] = useState<Proposta | null>(null);
  const [extrato, setExtrato] = useState<Extrato | null>(null);
  const [saldo, setSaldo] = useState<number | null>(null);
  const [nomeConta, setNomeConta] = useState("");
  const [entradas, setEntradas] = useState<ItemEditavel[]>([]);
  const [fixas, setFixas] = useState<ItemEditavel[]>([]);
  const [cartoes, setCartoes] = useState<ItemEditavel[]>([]);
  const [diaADia, setDiaADia] = useState<ItemEditavel[]>([]);
  const [erroSalvar, setErroSalvar] = useState<string | null>(null);
  const [salvando, iniciar] = useTransition();
  const entradaArquivo = useRef<HTMLInputElement>(null);
  const mesAtual = hoje.slice(0, 7);
  const nomeMes = nomeDoMes(mesAtual).toLowerCase();
  const nomeBanco = banco && banco !== "outro" ? BANCOS.find((b) => b.id === banco)!.nome : undefined;
  const primeiroNome = nome.trim().split(/\s+/)[0];

  async function lerArquivo(arquivo: File) {
    setEtapa("lendo");
    const bytes = new Uint8Array(await arquivo.arrayBuffer());
    // A leitura é instantânea; a tela "Lendo" fica um instante para a pessoa ver o que está acontecendo.
    const [r] = await Promise.all([Promise.resolve().then(() => lerExtrato(bytes)), new Promise((ok) => setTimeout(ok, 1400))]);
    seguir(r, bytes);
  }

  function seguir(r: ReturnType<typeof lerExtrato>, bytes: Uint8Array) {
    if (ehErro(r)) {
      setErroArquivo(r.erro);
      setEtapa("erro");
      return;
    }
    if (ehPedidoDeMapeamento(r)) {
      setPedido({ bytes, pedido: r });
      setEtapa("mapear");
      return;
    }
    const p = montarProposta(r, hoje);
    setExtrato(r);
    setProposta(p);
    prepararRevisao(p);
    const temAviso = p.avisos.periodoCurto || p.avisos.extratoAntigo || bancoDiferente(r) || p.entradas.length + p.fixas.length + p.cartoes.length === 0;
    setEtapa(temAviso ? "aviso" : "saldo");
  }

  function bancoDiferente(e: Extrato) {
    return Boolean(e.banco && nomeBanco && e.banco !== nomeBanco);
  }

  function prepararRevisao(p: Proposta) {
    setSaldo(p.saldo ?? null);
    setNomeConta(p.banco ?? nomeBanco ?? "Conta corrente");
    setEntradas(
      p.entradas.map((e) => ({
        id: e.chave,
        usar: true,
        descricao: e.descricao,
        valor: e.valor,
        dia: e.dia,
        etiqueta: e.tipoReceita === "salario" ? "Salário" : "Entrada",
        nota: e.jaNoMes ? `Já entrou em ${nomeMes}: está no saldo de hoje.` : undefined,
      })),
    );
    setFixas(
      p.fixas.map((f) => ({
        id: f.chave,
        usar: true,
        descricao: f.descricao,
        valor: f.valor,
        dia: f.dia,
        etiqueta: f.categoria,
        nota: [f.variavel ? "O valor muda todo mês: usamos a média." : "", f.jaNoMes ? `Já saiu em ${nomeMes}, não conta de novo.` : ""].filter(Boolean).join(" ") || undefined,
      })),
    );
    setCartoes(
      p.cartoes.map((c) => ({
        id: c.chave,
        usar: true,
        descricao: c.nome,
        valor: c.faturaMedia,
        dia: c.diaVencimento,
        nota: c.pagaNesteMes ? `A fatura de ${nomeMes} já foi paga: a reserva começa no mês que vem.` : "Fatura média. Vira uma reserva mensal para a fatura.",
      })),
    );
    setDiaADia(
      p.diaADia.map((g) => ({
        id: g.categoria,
        usar: true,
        descricao: g.categoria === "Outros" ? "Outros gastos" : g.categoria,
        valor: g.mediaMensal,
        nota: g.gastoNoMes ? `Em ${nomeMes} já saíram ${formatarReais(g.gastoNoMes)}.` : undefined,
      })),
    );
  }

  const mudar = (set: typeof setFixas) => (id: string, m: Partial<ItemEditavel>) => set((lista) => lista.map((i) => (i.id === id ? { ...i, ...m } : i)));

  function criar() {
    if (!proposta || saldo === null) return;
    const usados = (lista: ItemEditavel[]) => lista.filter((i) => i.usar && i.valor && i.valor > 0 && i.descricao.trim());
    const porChave = <T extends { chave: string }>(lista: T[]) => new Map(lista.map((x) => [x.chave, x]));
    const entradasP = porChave(proposta.entradas);
    const fixasP = porChave(proposta.fixas);
    const cartoesP = porChave(proposta.cartoes);
    const gastos = new Map(proposta.diaADia.map((g) => [g.categoria, g]));
    const confirmada: PropostaConfirmada = {
      nomeConta: nomeConta.trim() || "Conta corrente",
      saldo,
      formato: proposta.formato,
      entradas: usados(entradas).map((i) => ({
        descricao: i.descricao.trim(),
        valor: i.valor!,
        dia: i.dia ?? 1,
        tipoReceita: entradasP.get(i.id)?.tipoReceita ?? "outras",
        jaNoMes: entradasP.get(i.id)?.jaNoMes ?? false,
      })),
      fixas: usados(fixas).map((i) => ({ descricao: i.descricao.trim(), valor: i.valor!, dia: i.dia ?? 1, categoria: fixasP.get(i.id)?.categoria, jaNoMes: fixasP.get(i.id)?.jaNoMes ?? false })),
      cartoes: usados(cartoes).map((i) => ({ nome: i.descricao.trim().slice(0, 40), diaVencimento: i.dia ?? 10, faturaMedia: i.valor!, pagaNesteMes: cartoesP.get(i.id)?.pagaNesteMes ?? false })),
      diaADia: usados(diaADia).map((i) => {
        const g = gastos.get(i.id);
        return { categoria: i.id, mediaMensal: i.valor!, restanteNoMes: Math.max(0, i.valor! - (g?.gastoNoMes ?? 0)) };
      }),
      lancamentosDoMes: proposta.lancamentosDoMes.slice(0, 400).map((l) => ({ ...l, descricao: l.descricao.slice(0, 80) || "Gasto" })),
    };
    setErroSalvar(null);
    iniciar(async () => {
      const r = await configurarPorExtrato(confirmada);
      if (r.ok) setEtapa("pronto");
      else setErroSalvar(r.erro);
    });
  }

  // ---------- Telas ----------

  if (etapa === "comoFunciona") {
    return (
      <Tela
        passos={{ total: 4, atual: 1 }}
        centro
        rodape={
          <>
            <Botao onClick={() => setEtapa("banco")} className="w-full">
              Começar
            </Botao>
            <SeloSeguro />
          </>
        }
      >
        <div className="relative mt-2">
          <Palco src={ILUS("mao-extrato")} tamanho={232} />
          <Destaque icone="arquivo" rotulo="Últimos" valor="90 dias" className="-right-8 bottom-5" />
        </div>
        <h1 className="titulo mt-8 text-[1.75rem]">Olá, {primeiroNome}. Seu extrato vira um plano</h1>
        <p className="mt-3 max-w-[20rem] text-cinza">Você manda o extrato dos últimos 90 dias, a gente encontra o que se repete e mostra quanto vai sobrar em cada mês.</p>
        <ol className="mt-7 w-full space-y-2.5 text-left">
          {["Escolha o seu banco", "Exporte o extrato da conta", "Envie o arquivo e confira o que encontramos"].map((t, i) => (
            <li key={t} className="flex items-center gap-3 rounded-[1.125rem] bg-papel p-3 shadow-cartao">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-verde text-sm font-semibold text-tinta">{i + 1}</span>
              {t}
            </li>
          ))}
        </ol>
      </Tela>
    );
  }

  if (etapa === "banco") {
    return (
      <Tela
        voltar={() => setEtapa("comoFunciona")}
        passos={{ total: 4, atual: 2 }}
        rodape={
          <Botao onClick={() => setEtapa("exportar")} disabled={!banco} className="w-full">
            Continuar
          </Botao>
        }
      >
        <span className="text-xs font-semibold tracking-[0.08em] text-cinza uppercase">Etapa 2 de 4</span>
        <h1 className="titulo mt-2 text-[1.75rem]">Qual é o seu banco?</h1>
        <p className="mt-2 text-cinza">O da conta onde cai o salário e saem as contas.</p>
        <fieldset className="mt-6">
          <legend className="sr-only">Banco</legend>
          <div className="grid grid-cols-3 gap-2.5">
            {[...BANCOS.map((b) => ({ id: b.id, nome: b.nome })), { id: "outro" as const, nome: "Outro" }].map((b) => (
              <label
                key={b.id}
                className="flex min-h-[5.5rem] cursor-pointer flex-col items-center justify-center gap-2 rounded-[1.25rem] bg-papel p-2 text-center text-sm font-semibold shadow-cartao transition-colors has-[:checked]:bg-verde has-[:checked]:text-tinta has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2"
              >
                <input type="radio" name="banco" value={b.id} checked={banco === b.id} onChange={() => setBanco(b.id)} className="sr-only" />
                <Icone nome="banco" tamanho={22} mono={banco === b.id} />
                {b.nome}
              </label>
            ))}
          </div>
        </fieldset>
      </Tela>
    );
  }

  if (etapa === "exportar") {
    const passos = COMO_EXPORTAR[banco ?? "outro"];
    return (
      <Tela
        voltar={() => setEtapa("banco")}
        passos={{ total: 4, atual: 3 }}
        rodape={
          <>
            <Botao onClick={() => setEtapa("enviar")} className="w-full">
              Já exportei
            </Botao>
            <Botao variante="secundario" onClick={() => setEtapa("soSaldo")} className="w-full">
              Não consigo exportar agora
            </Botao>
          </>
        }
      >
        <div className="flex justify-center">
          <Palco src={ILUS("mao-celular")} tamanho={176} />
        </div>
        <h1 className="titulo mt-6 text-[1.75rem]">Exporte o extrato{nomeBanco ? ` do ${nomeBanco}` : ""}</h1>
        <p className="mt-2 text-cinza">Da conta corrente, dos últimos 90 dias. O cartão de crédito fica para depois.</p>
        <ol className="mt-6 space-y-0">
          {passos.map((p, i) => (
            <li key={p} className="relative flex gap-4 pb-5 last:pb-0">
              {i < passos.length - 1 ? <span aria-hidden className="absolute top-9 bottom-1 left-[1.0625rem] border-l-2 border-dashed border-linha" /> : null}
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-floresta text-sm font-semibold text-sobre-floresta">{i + 1}</span>
              <span className="pt-1.5">{p}</span>
            </li>
          ))}
        </ol>
        <div className="mt-6">
          <Dica icone="arquivo">OFX é o melhor formato: traz o saldo e lê sem erro. Sem OFX, use CSV. PDF não serve.</Dica>
        </div>
      </Tela>
    );
  }

  if (etapa === "enviar" || etapa === "erro") {
    const erros: Record<ErroArquivo, { titulo: string; texto: string }> = {
      formato: { titulo: "Não conseguimos ler este arquivo", texto: "O Dinheiro lê extratos em OFX ou CSV. Se o banco só deu PDF, volte e procure a opção de exportar em OFX." },
      vazio: { titulo: "Este extrato está vazio", texto: "O arquivo não tem nenhuma transação. Confira o período escolhido no banco e exporte de novo." },
      grande: { titulo: "Este arquivo é grande demais", texto: "Um extrato de 90 dias tem bem menos que 5 MB. Confira se é o arquivo certo." },
    };
    return (
      <Tela
        voltar={() => setEtapa("exportar")}
        passos={{ total: 4, atual: 4 }}
        rodape={
          <>
            <Botao onClick={() => entradaArquivo.current?.click()} className="w-full">
              {etapa === "erro" ? "Escolher outro arquivo" : "Escolher o arquivo"}
            </Botao>
            <SeloSeguro />
          </>
        }
      >
        <h1 className="titulo text-[1.75rem]">{etapa === "erro" ? erros[erroArquivo].titulo : "Envie o extrato"}</h1>
        <p className="mt-2 text-cinza">{etapa === "erro" ? erros[erroArquivo].texto : "O arquivo que você exportou, em OFX ou CSV."}</p>
        <label
          className={`mt-7 flex cursor-pointer flex-col items-center gap-3 rounded-[1.75rem] border-2 border-dashed p-6 text-center transition-colors hover:bg-papel ${etapa === "erro" ? "border-negativo" : "border-campo"}`}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const f = e.dataTransfer.files[0];
            if (f) void lerArquivo(f);
          }}
        >
          <Palco src={ILUS(etapa === "erro" ? "ob-extrato" : "mao-arrasta-arquivo")} tamanho={150} />
          <span className="font-semibold">Toque para escolher ou arraste o arquivo aqui</span>
          <span className="text-sm text-cinza">.ofx ou .csv, até 5 MB</span>
          <input
            ref={entradaArquivo}
            type="file"
            accept=".ofx,.csv,.txt,application/x-ofx,text/csv,text/plain"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) void lerArquivo(f);
            }}
          />
        </label>
        <button type="button" onClick={() => setEtapa("soSaldo")} className="mt-5 min-h-11 self-center text-sm font-semibold text-cinza underline underline-offset-4">
          Começar só com o saldo
        </button>
      </Tela>
    );
  }

  if (etapa === "lendo") {
    return (
      <Tela centro>
        <div className="flex flex-1 flex-col items-center justify-center pb-16" role="status" aria-live="polite">
          <div className="relative">
            <span aria-hidden className="absolute -inset-3 animate-[spin_6s_linear_infinite] rounded-full border-2 border-dashed border-verde motion-reduce:animate-none" />
            <Palco src={ILUS("ob-lupa")} tamanho={200} cantos />
          </div>
          <h1 className="titulo mt-10 text-[1.75rem]">Lendo seu extrato</h1>
          <p className="mt-2 max-w-[18rem] text-cinza">Separando o que entra, as contas que se repetem, os cartões e o dia a dia.</p>
        </div>
      </Tela>
    );
  }

  if (etapa === "mapear" && pedido) {
    return <MapearColunas pedido={pedido.pedido} voltar={() => setEtapa("enviar")} aoConfirmar={(m) => seguir(lerExtrato(pedido.bytes, { ...m, linhaDoCabecalho: pedido.pedido.linhaDoCabecalho, separador: pedido.pedido.separador }), pedido.bytes)} />;
  }

  if (etapa === "aviso" && proposta && extrato) {
    const avisos: { icone: Parameters<typeof Icone>[0]["nome"]; texto: string }[] = [];
    if (bancoDiferente(extrato)) avisos.push({ icone: "banco", texto: `Este extrato parece ser do ${extrato.banco}, não do ${nomeBanco}. Se é a conta certa, siga em frente.` });
    if (proposta.avisos.periodoCurto) avisos.push({ icone: "relogio", texto: `Seu extrato tem ${proposta.dias} dias. Com 90, encontramos mais coisas que se repetem.` });
    if (proposta.avisos.extratoAntigo) avisos.push({ icone: "meses", texto: `Seu extrato vai até ${dataCurta(proposta.fim)}. Na próxima tela, digite o saldo de hoje.` });
    if (!proposta.entradas.length && !proposta.fixas.length && !proposta.cartoes.length)
      avisos.push({ icone: "repete", texto: "Não achamos contas que se repetem. Tudo bem: você pode lançá-las depois." });
    return (
      <Tela
        voltar={() => setEtapa("enviar")}
        centro
        rodape={
          <>
            <Botao onClick={() => setEtapa("saldo")} className="w-full">
              Continuar assim
            </Botao>
            <Botao variante="secundario" onClick={() => setEtapa("enviar")} className="w-full">
              Trocar o arquivo
            </Botao>
          </>
        }
      >
        <Palco src={ILUS("ob-ampulheta")} tamanho={180} />
        <h1 className="titulo mt-7 text-[1.75rem]">Antes de seguir</h1>
        <p className="mt-2 text-cinza">
          Lemos {proposta.transacoes} transações, de {dataCurta(proposta.inicio)} a {dataCurta(proposta.fim)}.
        </p>
        <div className="mt-6 w-full space-y-2.5">
          {avisos.map((a) => (
            <Dica key={a.texto} icone={a.icone}>
              {a.texto}
            </Dica>
          ))}
        </div>
      </Tela>
    );
  }

  const revisao = (n: number) => ({ total: 5, atual: n });

  if (etapa === "saldo" && proposta) {
    return (
      <Tela
        voltar={() => setEtapa("enviar")}
        passos={revisao(1)}
        rodape={
          <Botao onClick={() => setEtapa("entradas")} disabled={saldo === null || !nomeConta.trim()} className="w-full">
            Continuar
          </Botao>
        }
      >
        <span className="text-xs font-semibold tracking-[0.08em] text-cinza uppercase">Revisão · 1 de 5</span>
        <h1 className="titulo mt-2 text-[1.75rem]">Seu saldo hoje</h1>
        <p className="mt-2 text-cinza">
          {proposta.saldo === undefined
            ? "O arquivo não diz o saldo de hoje. Confira no app do banco e digite aqui."
            : proposta.avisos.saldoDesatualizado
              ? `Seu extrato vai até ${dataCurta(proposta.fim)}. Se algo entrou ou saiu depois, ajuste o saldo.`
              : "Veio do extrato. É o ponto de partida dos seus próximos meses."}
        </p>
        <div className="mt-6">
          <div className="bloco-saldo relative grid gap-3 overflow-hidden p-6 pr-24">
            {/* A mão sobe da borda de baixo do bloco, que esconde o corte do pulso. */}
            {/* eslint-disable-next-line @next/next/no-img-element -- recorte local pequeno */}
            <img src={ILUS("recorte-mao-ok")} alt="" className="pointer-events-none absolute right-3 bottom-0 w-20" />
            <span className="text-[0.6875rem] font-semibold tracking-[0.08em] uppercase opacity-70">Na conta hoje</span>
            <div className="tema-floresta">
              <ValorEmLinha valor={saldo} aoMudar={setSaldo} rotulo="Saldo de hoje" grande />
            </div>
            <span className="text-xs opacity-70">Se estiver no negativo, digite também o sinal de menos.</span>
          </div>
        </div>
        <Campo id="nome-conta" rotulo="Nome da conta" value={nomeConta} onChange={(e) => setNomeConta(e.target.value)} maxLength={40} className="mt-6" />
      </Tela>
    );
  }

  if (etapa === "entradas" || etapa === "fixas" || etapa === "cartoes" || etapa === "diaADia") {
    const config = {
      entradas: { n: 2, titulo: "O que entra todo mês", texto: "Salário e outras entradas que se repetem. Desmarque o que não vale mais.", itens: entradas, set: setEntradas, comDia: true, vazio: "Não achamos entradas que se repetem. Você pode lançá-las depois.", proxima: "fixas" as Etapa, anterior: "saldo" as Etapa },
      fixas: { n: 3, titulo: "Contas fixas", texto: `Saem todo mês. O que já saiu em ${nomeMes} não conta de novo.`, itens: fixas, set: setFixas, comDia: true, vazio: "Não achamos contas que se repetem.", proxima: "cartoes" as Etapa, anterior: "entradas" as Etapa },
      cartoes: { n: 4, titulo: "Cartões", texto: "Achamos pelos pagamentos de fatura. As compras parceladas você lança depois, no cartão.", itens: cartoes, set: setCartoes, comDia: true, vazio: "Nenhum pagamento de fatura no extrato. Se tiver cartão, cadastre depois.", proxima: "diaADia" as Etapa, anterior: "fixas" as Etapa },
      diaADia: { n: 5, titulo: "Gastos do dia a dia", texto: "A média por mês de cada tipo de gasto. Vira uma reserva: o que você ainda vai gastar no mês já sai da sobra.", itens: diaADia, set: setDiaADia, comDia: false, vazio: "Não sobrou gasto solto para reservar.", proxima: "pronto" as Etapa, anterior: "cartoes" as Etapa },
    }[etapa];
    const total = somaMarcada(config.itens);
    const ultima = etapa === "diaADia";
    return (
      <Tela
        voltar={() => setEtapa(config.anterior)}
        passos={revisao(config.n)}
        rodape={
          <>
            {erroSalvar && ultima ? (
              <p role="alert" className="flex items-start gap-2 rounded-[1.125rem] bg-negativo-fundo p-3.5 text-sm font-medium text-negativo">
                <Icone nome="alerta" tamanho={18} mono />
                {erroSalvar}
              </p>
            ) : null}
            <Botao onClick={() => (ultima ? criar() : setEtapa(config.proxima))} carregando={salvando} className="w-full">
              {ultima ? "Começar" : total ? `Continuar · ${formatarReais(total)} por mês` : "Continuar"}
            </Botao>
          </>
        }
      >
        <span className="text-xs font-semibold tracking-[0.08em] text-cinza uppercase">Revisão · {config.n} de 5</span>
        <h1 className="titulo mt-2 text-[1.75rem]">{config.titulo}</h1>
        <p className="mt-2 mb-6 text-cinza">{config.texto}</p>
        {config.itens.length ? (
          <ListaRevisao itens={config.itens} aoMudar={mudar(config.set)} comDia={config.comDia} rotuloValor={etapa === "cartoes" ? "Fatura média" : "Valor"} />
        ) : (
          <div className="flex flex-col items-center gap-4 py-6 text-center">
            <Palco src={ILUS(etapa === "cartoes" ? "ob-cartao" : etapa === "diaADia" ? "ob-cofrinho" : "ob-casa")} tamanho={150} />
            <p className="max-w-[18rem] text-cinza">{config.vazio}</p>
          </div>
        )}
        {ultima && proposta && proposta.deixadosDeFora.length ? (
          <details className="mt-5 rounded-[1.25rem] bg-papel p-4 shadow-cartao">
            <summary className="cursor-pointer font-semibold">O que deixamos de fora ({proposta.deixadosDeFora.length})</summary>
            <p className="mt-2 text-sm text-cinza">Transferências entre suas contas, aplicações, rendimentos e compras estornadas não entram no plano.</p>
            <ul className="mt-3 divide-y divide-linha text-sm">
              {proposta.deixadosDeFora.map((d) => (
                <li key={d.chave} className="flex justify-between gap-3 py-2">
                  <span className="min-w-0 truncate">{d.descricao}</span>
                  <span className="numero shrink-0 text-cinza">{formatarReais(d.total)}</span>
                </li>
              ))}
            </ul>
          </details>
        ) : null}
      </Tela>
    );
  }

  if (etapa === "pronto") {
    const contas = fixas.filter((f) => f.usar).length;
    const entra = somaMarcada(entradas);
    return (
      <div className="tema-floresta flex min-h-dvh flex-col bg-floresta">
        <Tela
          centro
          rodape={
            <Botao
              onClick={() => {
                router.replace(INICIO_APP);
                router.refresh();
              }}
              className="w-full"
            >
              Ver o Dinheiro
            </Botao>
          }
        >
          <div className="relative mt-6">
            <Palco src={ILUS("il-aliviado")} tamanho={232} />
            <Destaque icone="salario" rotulo="Entra por mês" valor={formatarReais(entra)} className="-left-8 bottom-10 text-tinta [--tinta:#032602] [--papel:#fff] [--cinza:#4b6a4c] [--verde-claro:#c9f4d4]" />
            <Destaque icone="repete" rotulo="Contas fixas" valor={`${contas} ${contas === 1 ? "conta" : "contas"}`} className="-right-6 top-6 text-tinta [--tinta:#032602] [--papel:#fff] [--cinza:#4b6a4c] [--verde-claro:#c9f4d4]" />
          </div>
          <h1 className="titulo-impacto mt-10 text-[2.75rem]">Tudo pronto</h1>
          <p className="mt-3 max-w-[20rem] opacity-80">Seus próximos meses já estão aqui. Daqui em diante, é só lançar o que gastar, como numa mensagem: mercado 82,40.</p>
        </Tela>
      </div>
    );
  }

  // Começar só com o saldo: sem extrato, a conta nasce com o saldo de hoje e o resto se lança depois.
  return (
    <Tela
      voltar={() => setEtapa("enviar")}
      rodape={
        <>
          {erroSalvar ? (
            <p role="alert" className="rounded-[1.125rem] bg-negativo-fundo p-3.5 text-sm font-medium text-negativo">
              {erroSalvar}
            </p>
          ) : null}
          <Botao
            carregando={salvando}
            disabled={saldo === null || !nomeConta.trim()}
            onClick={() =>
              iniciar(async () => {
                const r = await comecarSoComSaldo({ nomeConta: nomeConta.trim(), saldo: saldo ?? 0 });
                if (r.ok) {
                  router.replace(INICIO_APP);
                  router.refresh();
                } else setErroSalvar(r.erro);
              })
            }
            className="w-full"
          >
            Começar
          </Botao>
        </>
      }
    >
      <h1 className="titulo text-[1.75rem]">Começar só com o saldo</h1>
      <p className="mt-2 text-cinza">Sem o extrato, o Dinheiro começa com o que tem na conta hoje. Salário, contas fixas e cartões você lança depois, aqui nas Finanças.</p>
      <div className="bloco-saldo mt-7 grid gap-3 p-6">
        <span className="text-[0.6875rem] font-semibold tracking-[0.08em] uppercase opacity-70">Na conta hoje</span>
        <div className="tema-floresta">
          <ValorEmLinha valor={saldo} aoMudar={setSaldo} rotulo="Saldo de hoje" grande />
        </div>
      </div>
      <Campo
        id="nome-conta-saldo"
        rotulo="Nome da conta"
        value={nomeConta}
        onChange={(e) => setNomeConta(e.target.value)}
        placeholder={nomeBanco ?? "Ex.: Nubank"}
        maxLength={40}
        className="mt-6"
      />
    </Tela>
  );
}

/** "Qual coluna é o quê?": o CSV não tinha um cabeçalho que o leitor reconhecesse. */
function MapearColunas({ pedido, voltar, aoConfirmar }: { pedido: PedidoDeMapeamento; voltar: () => void; aoConfirmar: (m: { data: number; descricao: number; valor: number }) => void }) {
  const [mapa, setMapa] = useState<{ data?: number; descricao?: number; valor?: number }>({});
  const completo = mapa.data !== undefined && mapa.descricao !== undefined && mapa.valor !== undefined && new Set([mapa.data, mapa.descricao, mapa.valor]).size === 3;
  const campos = [
    { chave: "data" as const, rotulo: "Data" },
    { chave: "descricao" as const, rotulo: "Descrição" },
    { chave: "valor" as const, rotulo: "Valor" },
  ];
  return (
    <Tela
      voltar={voltar}
      rodape={
        <Botao onClick={() => completo && aoConfirmar(mapa as { data: number; descricao: number; valor: number })} disabled={!completo} className="w-full">
          Continuar
        </Botao>
      }
    >
      <h1 className="titulo text-[1.75rem]">Qual coluna é o quê?</h1>
      <p className="mt-2 text-cinza">Não reconhecemos as colunas deste CSV. Diga onde está a data, a descrição e o valor.</p>
      <div className="superficie mt-6 overflow-x-auto p-3">
        <table className="w-full text-left text-sm">
          <thead>
            <tr>
              {pedido.colunas.map((c, i) => (
                <th key={i} scope="col" className="px-2 py-1.5 font-semibold whitespace-nowrap">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {pedido.amostra.map((linha, i) => (
              <tr key={i} className="border-t border-linha">
                {pedido.colunas.map((_, j) => (
                  <td key={j} className="px-2 py-1.5 whitespace-nowrap text-cinza">
                    {linha[j] ?? ""}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-5 grid gap-3">
        {campos.map((c) => (
          <label key={c.chave} className="flex items-center justify-between gap-3 font-medium">
            {c.rotulo}
            <select
              value={mapa[c.chave] ?? ""}
              onChange={(e) => setMapa((m) => ({ ...m, [c.chave]: e.target.value === "" ? undefined : Number(e.target.value) }))}
              className="min-h-11 w-1/2 rounded-[var(--raio)] border border-campo bg-papel px-3 text-base"
            >
              <option value="">Escolha</option>
              {pedido.colunas.map((col, i) => (
                <option key={i} value={i}>
                  {col}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
    </Tela>
  );
}

/** "2026-10-12" → "12/10". */
function dataCurta(data: string): string {
  return `${data.slice(8, 10)}/${data.slice(5, 7)}`;
}
