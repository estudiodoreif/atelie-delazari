import type { Payload, PayloadRequest } from "payload";

/**
 * Importação do Trello do ateliê (12/12/2026), com o ok do Gustavo: o que estava no quadro "Ateliê Delazari"
 * vira pedidos, clientes, madeiras e uma pasta de notas no painel. Roda uma vez, pela migração
 * 20261212_230000_importar_trello. Se a pasta "Do Trello" já existe, não faz nada.
 */

type No = { type: string; attrs?: Record<string, unknown>; content?: No[]; text?: string };

const PASTA = "Do Trello";

const texto = (t: string): No[] => (t ? [{ type: "text", text: t }] : []);
const p = (t: string): No => ({ type: "paragraph", content: texto(t) });
const h = (t: string): No => ({ type: "heading", attrs: { level: 2 }, content: texto(t) });
const tarefas = (itens: [string, boolean][]): No => ({
  type: "taskList",
  content: itens.map(([t, feito]) => ({ type: "taskItem", attrs: { checked: feito }, content: [p(t)] })),
});
const lista = (itens: string[]): No => ({ type: "bulletList", content: itens.map((t) => ({ type: "listItem", content: [p(t)] })) });
const numerada = (itens: string[]): No => ({ type: "orderedList", attrs: { start: 1 }, content: itens.map((t) => ({ type: "listItem", content: [p(t)] })) });
const doc = (...content: No[]) => ({ type: "doc", content });

/* ---------------- Notas ---------------- */

const PERFIL = doc(
  p("O passo a passo para arrumar o perfil do Instagram, como estava no Trello. Marque o que for fazendo."),
  h("Etapa 1 · Perfil (30 a 60 min, faça primeiro)"),
  tarefas([
    ["Alterar o campo \"Nome\" para algo como Ateliê Delazari | Colheres e tábuas de madeira", true],
    ["Reescrever a bio para que caiba sem cortar no \"mais\": o que faz, o tipo de peça, o envio e a chamada para ação", true],
    ["Trocar o link da bio pelo link direto do WhatsApp com mensagem pré-pronta (ou deixar o WhatsApp em primeiro na página de links)", true],
    ["Conferir o botão de contato (WhatsApp ou e-mail) no perfil profissional", true],
    ["Simplificar a foto de perfil: iniciais legíveis em tamanho pequeno, fundo claro ou cor de madeira", true],
  ]),
  p("Bio de exemplo: Peças funcionais em madeira nobre, feitas à mão 🪵 / Colheres · tábuas · petisqueiras / 📦 Envio para todo o Brasil / 👇 Peça seu orçamento no WhatsApp"),
  h("Etapa 2 · Destaques (1 a 2 h)"),
  tarefas([
    ["Criar Como comprar (encomenda ou pronta entrega, prazo, pagamento, frete)", false],
    ["Criar Preços (faixa de valores por tipo de peça)", false],
    ["Criar Madeiras (espécies e características)", false],
    ["Criar Cuidados (como limpar e passar óleo)", false],
    ["Criar Feiras / Onde estamos (se vende presencialmente)", false],
    ["Manter e atualizar Produção e Clientes", false],
    ["Colocar capas padronizadas nos destaques (mesmo estilo e cor)", false],
  ]),
  h("Etapa 3 · Grid e fixados (30 min)"),
  tarefas([
    ["Trocar o 3º post fixado (\"1 mês produzindo pra dia de feira\") por um post de prova social ou um \"como encomendar\"", false],
    ["Manter fixados o post das colheres lado a lado e o Reel da colher esculpida", false],
    ["Padronizar o estilo das capas dos Reels (mesma fonte e enquadramento)", false],
  ]),
  h("Etapa 4 · Novo conteúdo (próximas 2 semanas)"),
  tarefas([
    ["Reel 1: peça em uso na cozinha (colher mexendo a panela)", false],
    ["Reel 2: antes e depois do acabamento (óleo na veta)", false],
    ["Post: tábua ou petisqueira na mesa posta, com queijos e frutas", false],
    ["Post: detalhe da veta e medidas da peça", false],
    ["Post com preço e disponibilidade (\"Sob encomenda\" ou \"Disponível\")", false],
    ["Reel com gancho de resultado primeiro, por exemplo: \"Esta colher leva 3 horas para ficar pronta. Veja como.\"", false],
    ["Pedir fotos e depoimentos a clientes e repostar nos Stories", false],
  ]),
  h("Etapa 5 · Rotina em todo post"),
  tarefas([
    ["Fechar sempre com chamada para ação (\"Comente QUERO\" ou \"Chame no WhatsApp\")", false],
    ["Responder DMs e comentários em poucas horas", false],
    ["Marcar a espécie da madeira na legenda", false],
  ]),
  h("Etapa 6 · Métricas (após 30 dias)"),
  tarefas([
    ["Abrir Insights e anotar: visitas ao perfil, cliques no link/contato, alcance de não seguidores", false],
    ["Ver quais posts tiveram mais salvamentos e compartilhamentos", false],
    ["Contar quantas conversas viraram pedido", false],
    ["Repetir os formatos que mais salvaram e cortar os que menos performaram", false],
  ]),
);

const ALCANCE = doc(
  p("Estratégia para aumentar o alcance. Algumas regras para seguir durante esses 10 dias:"),
  numerada([
    "Comece pelo resultado ou pela curiosidade. Não comece o vídeo mostrando você ligando uma ferramenta ou preparando o ambiente.",
    "Grave sempre na vertical, em 9:16.",
    "Faça vídeos de aproximadamente 15 a 30 segundos, quando a ideia permitir.",
    "Use legendas na tela, pois muita gente assiste sem áudio.",
    "Mostre o produto nos primeiros 2 segundos.",
    "Termine sempre com uma pergunta, convite ou chamada para ação.",
    "Responda aos comentários e mensagens.",
    "Compartilhe todos os Reels nos Stories.",
  ]),
);

const IDEIAS_DE_VIDEO = [
  "Mostrar uma transformação: madeira bruta, ferramentas trabalhando, lixamento e peça finalizada. Gancho na tela: \"Você acredita que isso começou como um simples pedaço de madeira?\" Cenas: cortes rápidos do processo, close na textura e revelação final. Fechamento: \"Qual madeira você gostaria de ver transformada na próxima peça?\" Legenda: \"Um pedaço de madeira, algumas ferramentas e muitas horas de trabalho. É assim que nasce uma peça feita para durar. 🌳 Qual seria sua escolha?\" Hashtags: #ArtesanatoEmMadeira #MarcenariaArtesanal #FeitoAMao #Woodworking #AtelieDelazari #MadeiraNatural Música: Yellow — Coldplay. Para uma transformação com clima emocional.",
  "Apresentar 5 fotos de peças diferentes. Uma foto por peça, com detalhes dos veios e acabamento. Gancho na primeira imagem: \"Qual dessas peças teria lugar na sua casa?\" Ordem: petisqueira folha, tigela canoa, tábua de corte, petisqueira de quatro divisões e detalhes de uma peça. Fechamento: \"Comente o número da sua favorita!\" Legenda: \"Cada pedaço de madeira tem sua própria personalidade. Aqui no Ateliê Delazari, procuro valorizar cada detalhe e transformar matéria-prima natural em peças únicas. Qual é a sua favorita?\" Hashtags: #DecoracaoRustica #ArtesanatoBrasileiro #MadeiraNobre #DesignArtesanal #FeitoAMao Música: instrumental acústico ou My Moon My Man — FINNEAS, se fizer uma versão em vídeo do carrossel.",
  "Mostrar você entalhando uma peça, utilizando faca, goiva e ferramentas manuais. Gancho: \"Nem tudo precisa de uma máquina para ganhar forma.\" Cenas: mãos trabalhando, cavacos caindo, som da ferramenta na madeira e resultado final. Fechamento: \"Você também valoriza produtos feitos à mão?\" Legenda: \"O processo faz parte da peça. Cada corte, cada detalhe e cada acabamento carregam um pouco do tempo e da dedicação de quem produz.\" Hashtags: #EntalheEmMadeira #WoodCarving #Artesao #TrabalhoManual #AtelieArtesanal Música: áudio original da ferramenta. Deixe o som do entalhe aparecer.",
  "Mostrar uma tábua de araribá amarelo sobre uma mesa, com carne assada, faca, sal grosso e acompanhamentos. Gancho: \"Uma tábua dessas muda completamente a apresentação da sua mesa.\" Cenas: mesa vazia, entrada da tábua, montagem dos alimentos, close na madeira. Fechamento: \"Imagine essa peça na sua próxima reunião com amigos.\" Legenda: \"Não é apenas uma tábua de corte. É uma peça artesanal que também faz parte da experiência de receber bem. Produzida em madeira natural, com identidade própria.\" Hashtags: #TabuaDeMadeira #MesaPosta #Churrasco #ArtesanatoEmMadeira #DecoracaoDeMesa Música: Easy — Commodores, para um clima sofisticado e acolhedor.",
  "Mostrar sua rotina, ferramentas, ambiente de trabalho e um pouco da produção. Gancho: \"O que ninguém vê por trás de uma peça artesanal...\" Cenas: organização, escolha da madeira, ferramentas, trabalho e limpeza do espaço. Fechamento: \"Aqui é onde minhas ideias ganham forma. Seja bem-vindo ao ateliê!\" Legenda: \"Nem sempre é sobre o resultado final. Muitas vezes, a melhor parte está no processo, nos erros, nos aprendizados e na evolução diária.\" Hashtags: #VidaDeArtesao #AtelieDeMadeira #Marcenaria #ProcessoCriativo #Artesanato Música: Time — Pink Floyd, para uma montagem contemplativa, ou áudio original.",
  "Mostrar uma única peça por vários ângulos. Gancho: \"Uma peça artesanal nunca é apenas sobre o formato.\" Fotos: visão superior, lateral, textura, acabamento, detalhes do trabalho manual e peça em uso. Fechamento: \"Salve este post para se inspirar na próxima escolha de decoração.\" Legenda: \"A beleza está nos detalhes. Os veios naturais, o formato, a textura e o acabamento fazem parte da identidade de cada peça. É isso que torna cada trabalho especial.\" Hashtags: #DetalhesArtesanais #MadeiraNatural #ArtesanatoEmMadeira #DesignDeProduto #WoodDesign Música: good mood — room waves, caso transforme o carrossel em Reel.",
  "Um vídeo de transformação com foco no acabamento: madeira opaca recebendo óleo e revelando seus veios. Gancho: \"Espere até ver o que acontece quando essa madeira recebe o acabamento.\" Cenas: close antes, aplicação do acabamento, mudança de tonalidade e resultado. Fechamento: \"Você também acha essa transformação satisfatória?\" Legenda: \"Aquele momento em que os veios aparecem e a madeira revela toda a sua beleza. Uma das minhas partes favoritas do trabalho!\" Hashtags: #Woodworking #AcabamentoEmMadeira #MadeiraNobre #SatisfyingVideo #Artesanato Música: Dilruba Dilnasheen — Rito Riba, Siddhant kaushal. Experimente cortes sincronizados com o ritmo.",
  "Apresentar a petisqueira de quatro compartimentos em araribá amarelo. Gancho: \"Se você gosta de receber visitas, olha essa ideia!\" Cenas: mostrar a peça vazia, colocar diferentes petiscos, destacar os quatro compartimentos e o cabo queimado. Fechamento: \"Quer uma dessas? Me chama no Direct para consultar disponibilidade.\" Legenda: \"Uma peça que une funcionalidade, beleza e madeira natural. Ideal para compartilhar bons momentos. Produção artesanal do Ateliê Delazari. Consulte disponibilidade pelo Direct.\" Hashtags: #PetisqueiraDeMadeira #Petiscos #PresenteArtesanal #ArtesanatoBrasileiro #AtelieDelazari Música: Who You Share it with — Layup, para uma apresentação acolhedora.",
  "Um vídeo mais pessoal mostrando você trabalhando no ateliê, sem precisar falar para a câmera. Gancho: \"Não estou tentando ser melhor que ninguém. Só quero ser melhor do que fui ontem.\" Cenas: você trabalhando, treinando uma técnica, mostrando uma peça antiga e uma mais recente. Fechamento: \"Se você também está nessa jornada de evolução, vamos juntos.\" Legenda: \"Não existe competição quando o objetivo é evoluir. Cada peça ensina alguma coisa, cada erro deixa uma experiência e cada novo trabalho é uma oportunidade de melhorar. O importante é continuar.\" Hashtags: #EvolucaoPessoal #Artesao #ProcessoCriativo #VidaDeArtesao #FeitoAMao Música: Yellow — Coldplay ou Time — Pink Floyd.",
  "Publicar um carrossel com suas melhores peças disponíveis para venda. Gancho: \"Procurando uma peça de madeira que realmente tenha personalidade?\" Fotos: 4 a 6 produtos, com nome, madeira e medidas em cada imagem. Fechamento: \"Escolha sua favorita e me envie uma mensagem para consultar disponibilidade e valores.\" Legenda: \"Peças feitas à mão, em madeira natural e com atenção a cada detalhe. Aqui no Ateliê Delazari, cada criação tem seu próprio formato e personalidade. Gostou de alguma? Entre em contato pelo Direct e conheça as peças disponíveis.\" Hashtags: #CompreDeQuemFaz #ArtesanatoBrasileiro #MadeiraArtesanal #PresenteCriativo #AtelieDelazari #FeitoAMao Música: Deck The Halls (Jazz) — Global Genius, para entrar no clima de dezembro.",
];

/** Título de cada ideia: o começo dela, até o primeiro ":" ou ".". */
function tituloDaIdeia(ideia: string) {
  const fim = Math.min(...[ideia.indexOf(":"), ideia.indexOf(".")].filter((i) => i > 0));
  return ideia.slice(0, fim);
}

const VIDEOS = doc(...IDEIAS_DE_VIDEO.flatMap((ideia, i) => [h(`${i + 1}. ${tituloDaIdeia(ideia)}`), p(ideia)]));

const MUSICAS = doc(
  p("Músicas em alta, anotadas no Trello (captura de 4/12)."),
  lista([
    "Yellow — Coldplay",
    "Training Season — Dua Lipa: cortes rápidos e vídeos dinâmicos",
    "white xmas — Sabrina Carpenter: produtos, presentes e Natal",
    "All I Want for Christmas Is You — Mariah Carey: vitrine e ideias de presentes",
    "Dilruba Dilnasheen — Rito Riba: áudio em crescimento",
    "Easy — Commodores: fotografia de produto e mesa posta",
  ]),
);

const A_FAZER = doc(
  tarefas([
    ["Mercado Livre", false],
    ["Shopee", false],
    ["Instagram", false],
    ["Visitar lojas de artesanato e móveis", false],
  ]),
  h("Mercado Livre"),
  tarefas([
    ["Terminar de cadastrar os produtos", false],
    ["Conferir os preços", false],
    ["Adicionar o texto abaixo nas descrições", false],
  ]),
  p(
    "Informação importante: todas as nossas peças são produzidas artesanalmente, com atenção a cada detalhe. Por isso, podem ocorrer pequenas variações nas medidas, características naturais da madeira e acabamento. Essas diferenças fazem parte do processo artesanal, sem alterar o formato ou a proposta original do produto. Cada peça é única!",
  ),
);

const COMPRAS = doc(
  tarefas([
    ["Lixadeira orbital", false],
    ["Sargentos", false],
    ["Cola para madeira atóxica", false],
    ["Plaina", false],
    ["Lixas redondas de velcro, grande e pequena", false],
  ]),
);

const IDEIAS_DE_PECAS = doc(lista(["Luminária", "Abajur", "Fruteira de folha", "Fruteira ornamental", "Centro de mesa"]));

const CUSTOS = doc(
  h("Gasto bruto"),
  lista(["Madeira: 1 m³ custa uns R$ 6 mil, então 1 tábua de araribá de 3 m por 25 cm de largura sai por R$ 135", "Lixa", "Óleo", "Cera"]),
  h("Estoque de madeira"),
  lista(["Araribá amarelo", "Licurana", "Canela", "Imbuia", "Jacarandá violeta", "Laranjeira"]),
  p("Essas madeiras também estão em Loja › Madeiras."),
);

const CATALOGO = doc(
  p("As categorias do catálogo no Trello. No site hoje aparecem só Fruteiras, Porta-copo, Tábuas e Utensílios."),
  lista([
    "Colher de madeira",
    "Utensílios de cozinha",
    "Pratos",
    "Tigelas",
    "Fruteiras",
    "Petisqueiras",
    "Tábuas de corte",
    "Cinzeiros",
    "Incensários",
    "Diversidades",
    "Paraletes de madeira",
  ]),
);

const NOTAS: [string, ReturnType<typeof doc>][] = [
  ["A fazer", A_FAZER],
  ["Perfil do Instagram", PERFIL],
  ["Estratégias de alcance", ALCANCE],
  ["Ideias de vídeo", VIDEOS],
  ["Músicas em alta", MUSICAS],
  ["Ideias de peças", IDEIAS_DE_PECAS],
  ["Compras", COMPRAS],
  ["Custos e estoque", CUSTOS],
  ["Catálogo", CATALOGO],
];

/* ---------------- Madeiras ---------------- */

const MADEIRAS = [
  { nome: "Araribá amarelo", frase: "madeira de araribá amarelo", tom: "#c8963e" },
  { nome: "Licurana", frase: "madeira de licurana", tom: "#9a5b3c" },
  { nome: "Canela", frase: "madeira de canela", tom: "#c79a62" },
  { nome: "Imbuia", frase: "madeira de imbuia", tom: "#5a3d2b" },
  { nome: "Jacarandá violeta", frase: "madeira de jacarandá violeta", tom: "#4a2a33" },
  { nome: "Laranjeira", frase: "madeira de laranjeira", tom: "#e2cfa6" },
];

/* ---------------- Clientes e pedidos ---------------- */

type Item = { descricao: string; quantidade?: number; madeira?: string; personalizacao?: string };
type PedidoDoTrello = {
  cliente: { nome: string; cidade?: string; uf?: string };
  titulo: string;
  etapa: "producao" | "pronto" | "entregue";
  itens: Item[];
  notas?: string;
};

const PEDIDOS: PedidoDoTrello[] = [
  // Vendas (já entregues)
  {
    cliente: { nome: "Victor" },
    titulo: "Colheres, tábuas e bowl",
    etapa: "entregue",
    itens: [
      { descricao: "Colher dosadora", quantidade: 2 },
      { descricao: "Tábua de corte grande" },
      { descricao: "Tábua de corte média" },
      { descricao: "Bowl" },
      { descricao: "Cinzeiro com o fundo preto" },
      { descricao: "Colher para panela" },
    ],
    notas: "Entradas anotadas no Trello: 1/3 de R$ 200.",
  },
  {
    cliente: { nome: "Sonia" },
    titulo: "Tábua, petisqueira e prato",
    etapa: "entregue",
    itens: [{ descricao: "Tábua de corte" }, { descricao: "Petisqueira" }, { descricao: "Prato com cabo" }],
    notas: "Entradas anotadas no Trello: 1/2 de R$ 225.",
  },
  {
    cliente: { nome: "Lucas (primo)" },
    titulo: "Banco e paraletes",
    etapa: "entregue",
    itens: [
      { descricao: "Banco", madeira: "Araribá amarelo" },
      { descricao: "Par de paraletes", madeira: "Araribá amarelo" },
    ],
  },
  {
    cliente: { nome: "Leandro", cidade: "Jaraguá do Sul", uf: "SC" },
    titulo: "Tábua, prato, colher e pilão",
    etapa: "entregue",
    itens: [
      { descricao: "Tábua de corte com canaleta e cabo queimado", madeira: "Araribá amarelo" },
      { descricao: "Prato pequeno", madeira: "Araribá amarelo" },
      { descricao: "Colher de porção", madeira: "Araribá amarelo" },
      { descricao: "Pilão", madeira: "Araribá amarelo" },
    ],
  },
  { cliente: { nome: "Kim" }, titulo: "Cinzeiro", etapa: "entregue", itens: [{ descricao: "Cinzeiro", madeira: "Imbuia" }] },
  {
    cliente: { nome: "Adriano", cidade: "Curitiba", uf: "PR" },
    titulo: "Cinzeiros quadrados",
    etapa: "entregue",
    itens: [{ descricao: "Cinzeiro quadrado", quantidade: 4, personalizacao: "Imbuia e licurana" }],
  },
  {
    cliente: { nome: "Carol", cidade: "Curitiba", uf: "PR" },
    titulo: "Tigela de folha de figueira",
    etapa: "entregue",
    itens: [{ descricao: "Tigela de folha de figueira", madeira: "Licurana" }],
  },
  {
    cliente: { nome: "Madrinha" },
    titulo: "Utensílios de cozinha",
    etapa: "entregue",
    itens: [{ descricao: "Espátula", quantidade: 2 }, { descricao: "Concha" }, { descricao: "Colher grande de servir" }],
    notas: "Em licurana e araribá.",
  },
  {
    cliente: { nome: "Danielli", cidade: "Cascavel", uf: "PR" },
    titulo: "Petisqueira e tigela",
    etapa: "entregue",
    itens: [{ descricao: "Petisqueira de folha" }, { descricao: "Tigela ornamental" }],
    notas: "Em araribá e imbuia.",
  },
  {
    cliente: { nome: "Barroz" },
    titulo: "32 cinzeiros",
    etapa: "entregue",
    itens: [{ descricao: "Cinzeiro", quantidade: 32 }],
    notas: "Em imbuia, canela, licurana e araribá.",
  },
  { cliente: { nome: "Alutim" }, titulo: "32 tábuas de corte", etapa: "entregue", itens: [{ descricao: "Tábua de corte", quantidade: 32 }] },
  // Pedidos em andamento
  {
    cliente: { nome: "Jaben" },
    titulo: "Petisqueira e incensário",
    etapa: "pronto",
    itens: [{ descricao: "Petisqueira de folha" }, { descricao: "Incensário" }],
    notas: "No Trello, as duas peças já estavam marcadas como feitas.",
  },
  { cliente: { nome: "Laís" }, titulo: "Fruteira", etapa: "producao", itens: [{ descricao: "Fruteira", madeira: "Licurana" }] },
  { cliente: { nome: "Cheed" }, titulo: "Paraletes", etapa: "producao", itens: [{ descricao: "Paraletes de madeira" }] },
];

const NOTA_DO_PEDIDO = "Veio do Trello: o valor não estava anotado lá.";

export async function importarTrello(payload: Payload, req?: Partial<PayloadRequest>) {
  const ja = await payload.find({ collection: "notas", where: { and: [{ title: { equals: PASTA } }, { kind: { equals: "folder" } }] }, limit: 1, depth: 0, req });
  if (ja.totalDocs > 0) {
    payload.logger.info("Trello: já importado, nada a fazer.");
    return;
  }

  // Madeiras: as do Trello entram depois das que já existem.
  const existentes = await payload.find({ collection: "madeiras", pagination: false, depth: 0, req });
  const porNome = new Map(existentes.docs.map((m) => [m.nome.toLowerCase(), m.id]));
  let ordem = Math.max(0, ...existentes.docs.map((m) => m.ordem ?? 0));
  for (const m of MADEIRAS) {
    if (porNome.has(m.nome.toLowerCase())) continue;
    const criada = await payload.create({ collection: "madeiras", data: { ...m, ordem: ++ordem, ativa: true }, depth: 0, req });
    porNome.set(m.nome.toLowerCase(), criada.id);
  }

  // Clientes e pedidos.
  for (const pedido of PEDIDOS) {
    const achado = await payload.find({ collection: "clientes", where: { nome: { equals: pedido.cliente.nome } }, limit: 1, depth: 0, req });
    const cliente =
      achado.docs[0] ??
      (await payload.create({ collection: "clientes", data: { ...pedido.cliente, notas: "Veio do Trello." }, depth: 0, req }));
    await payload.create({
      collection: "pedidos",
      data: {
        titulo: pedido.titulo,
        cliente: cliente.id,
        etapa: pedido.etapa,
        canal: "outro",
        itens: pedido.itens.map((i) => ({
          descricao: i.descricao,
          quantidade: i.quantidade ?? 1,
          madeira: i.madeira ? porNome.get(i.madeira.toLowerCase()) : undefined,
          personalizacao: i.personalizacao,
        })),
        notas: [pedido.notas, NOTA_DO_PEDIDO].filter(Boolean).join("\n"),
      },
      depth: 0,
      req,
    });
  }

  // Notas: na pasta "Do Trello", de quem cuida da loja (o primeiro usuário "dono"; sem ele, o primeiro usuário).
  const donos = await payload.find({ collection: "usuarios", where: { papel: { equals: "dono" } }, sort: "id", limit: 1, depth: 0, req });
  const dono = donos.docs[0] ?? (await payload.find({ collection: "usuarios", sort: "id", limit: 1, depth: 0, req })).docs[0];
  if (!dono) {
    payload.logger.warn("Trello: nenhum usuário para guardar as notas.");
    return;
  }
  const pasta = await payload.create({ collection: "notas", data: { title: PASTA, kind: "folder", dono: dono.id }, depth: 0, req });
  for (const [title, body] of NOTAS) {
    await payload.create({ collection: "notas", data: { title, kind: "note", parent: pasta.id, body, dono: dono.id }, depth: 0, req });
  }
  payload.logger.info(`Trello: ${PEDIDOS.length} pedidos, ${NOTAS.length} notas e as madeiras importados.`);
}
