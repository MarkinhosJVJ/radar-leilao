import {
  pgTable,
  serial,
  text,
  integer,
  numeric,
  boolean,
  timestamp,
  jsonb,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";

/** Leiloeiro / site de leilão de onde vêm os lotes. */
export const leiloeiros = pgTable(
  "leiloeiros",
  {
    id: serial("id").primaryKey(),
    slug: text("slug").notNull(),
    nome: text("nome").notNull(),
    site: text("site").notNull(),
    /** Conector usado para coletar os lotes (null = só importação manual). */
    conector: text("conector"),
    ativo: boolean("ativo").notNull().default(true),
    criadoEm: timestamp("criado_em").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("leiloeiros_slug_idx").on(t.slug)],
);

export type Foto = { url: string };

export type AjustesLote = {
  /** Débitos (IPVA, multas...) apurados no Detran, em R$. */
  debitos?: number;
  /** true = edital diz que débitos ficam com quem arremata. */
  debitosFicam?: boolean;
  remocao?: number;
  vendaEstimada?: number;
  /** Lance que a pessoa pretende dar (simulação). */
  lancePretendido?: number;
  /** Conserto orçado, no lugar da reserva padrão. */
  consertos?: number;
  /** Lucro desejado neste carro (% sobre o gasto total). */
  lucroPct?: number;
  /** Preço por que o carro foi vendido, informado por você depois do leilão (R$). */
  precoFinal?: number;
};

/** Um lote (veículo) em leilão. Valores em reais (numeric). */
export const lotes = pgTable(
  "lotes",
  {
    id: serial("id").primaryKey(),
    leiloeiroId: integer("leiloeiro_id").references(() => leiloeiros.id),
    /** Coletor que trouxe o lote (mega, zuk, publicjud...); null = importado à mão. */
    fonte: text("fonte"),
    /** judicial | extrajudicial (leilão de banco ou de frota) | direta (venda sem leilão): uma aba para cada */
    tipo: text("tipo").notNull().default("judicial"),
    /** Extrajudicial: banco | frota */
    origem: text("origem"),
    /** Extrajudicial: quem está vendendo. */
    comitente: text("comitente"),
    /** Venda direta: quem pode comprar, cpf (qualquer pessoa) | cnpj (só revenda). Vazio = o site não diz. */
    comprador: text("comprador"),
    /** Extrajudicial: taxas fixas que o site informa (pátio, documentação), em R$. */
    taxas: numeric("taxas", { mode: "number" }),
    /** Identificador do lote no site de origem, para não duplicar. */
    idExterno: text("id_externo"),
    url: text("url"),
    titulo: text("titulo").notNull(),
    descricao: text("descricao"),

    // Veículo
    marca: text("marca"),
    modelo: text("modelo"),
    versao: text("versao"),
    anoFabricacao: integer("ano_fabricacao"),
    anoModelo: integer("ano_modelo"),
    placa: text("placa"),
    chassi: text("chassi"),
    renavam: text("renavam"),
    cor: text("cor"),
    combustivel: text("combustivel"),
    km: integer("km"),
    cidade: text("cidade"),
    uf: text("uf").default("SP"),
    localGuarda: text("local_guarda"),
    fotos: jsonb("fotos").$type<Foto[]>().notNull().default([]),

    // Processo
    processo: text("processo"),
    vara: text("vara"),
    foro: text("foro"),

    // Valores e datas
    avaliacao: numeric("avaliacao", { mode: "number" }),
    data1aPraca: timestamp("data_1a_praca"),
    lanceMinimo1a: numeric("lance_minimo_1a", { mode: "number" }),
    data2aPraca: timestamp("data_2a_praca"),
    lanceMinimo2a: numeric("lance_minimo_2a", { mode: "number" }),
    lanceAtual: numeric("lance_atual", { mode: "number" }),
    comissaoPct: numeric("comissao_pct", { mode: "number" }),
    aceitaParcelamento: boolean("aceita_parcelamento"),
    /** Trechos do edital sobre débitos, parcelamento etc. */
    textoEdital: text("texto_edital"),
    editalUrl: text("edital_url"),
    /** Última tentativa de baixar e ler o PDF do edital. */
    editalLidoEm: timestamp("edital_lido_em"),

    // FIPE
    fipeCodigo: text("fipe_codigo"),
    fipeValor: numeric("fipe_valor", { mode: "number" }),
    fipeReferencia: text("fipe_referencia"),
    fipeModelo: text("fipe_modelo"),
    /** Faixa das versões possíveis, quando o lote não diz a versão exata. */
    fipeMinimo: numeric("fipe_minimo", { mode: "number" }),
    fipeMaximo: numeric("fipe_maximo", { mode: "number" }),
    /** true = FIPE encontrada sozinha pelo sistema (vale conferir o modelo). */
    fipeAuto: boolean("fipe_auto").notNull().default(false),
    /** Última tentativa automática de achar a FIPE (para não insistir toda hora). */
    fipeTentadaEm: timestamp("fipe_tentada_em"),

    /** aberto | encerrado | arrematado | cancelado | suspenso */
    situacao: text("situacao").notNull().default("aberto"),
    favorito: boolean("favorito").notNull().default(false),
    anotacoes: text("anotacoes"),
    /** Valores que a pessoa informou e que substituem as estimativas. */
    ajustes: jsonb("ajustes").$type<AjustesLote>().notNull().default({}),
    /** Última vez que a varredura automática viu o lote no site do leiloeiro. */
    vistoNaFonteEm: timestamp("visto_na_fonte_em"),
    /** Última vez que a página do lote foi aberta e lida por inteiro. */
    detalhadoEm: timestamp("detalhado_em"),
    criadoEm: timestamp("criado_em").notNull().defaultNow(),
    atualizadoEm: timestamp("atualizado_em").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("lotes_origem_idx").on(t.leiloeiroId, t.idExterno)],
);

export type Movimentacao = { data: string; titulo: string; texto?: string };
export type Parte = { tipo: string; nome: string };

/** Dados do processo coletados no e-SAJ do TJSP. */
export const processos = pgTable("processos", {
  numero: text("numero").primaryKey(),
  codigoEsaj: text("codigo_esaj"),
  urlEsaj: text("url_esaj"),
  classe: text("classe"),
  assunto: text("assunto"),
  foro: text("foro"),
  vara: text("vara"),
  juiz: text("juiz"),
  situacao: text("situacao"),
  distribuicao: text("distribuicao"),
  valorAcao: text("valor_acao"),
  partes: jsonb("partes").$type<Parte[]>().notNull().default([]),
  movimentacoes: jsonb("movimentacoes").$type<Movimentacao[]>().notNull().default([]),
  /** ok | nao_encontrado | segredo | eproc | erro */
  status: text("status").notNull().default("ok"),
  erro: text("erro"),
  consultadoEm: timestamp("consultado_em").notNull().defaultNow(),
});

/** Itens que a pessoa confere à mão (Detran, visita, edital...). */
export type ItemConferencia = {
  id: string;
  status: "pendente" | "ok" | "problema";
  nota?: string;
};

export const conferencias = pgTable("conferencias", {
  loteId: integer("lote_id")
    .primaryKey()
    .references(() => lotes.id, { onDelete: "cascade" }),
  itens: jsonb("itens").$type<ItemConferencia[]>().notNull().default([]),
  conferidoPorHumano: boolean("conferido_por_humano").notNull().default(false),
  atualizadoEm: timestamp("atualizado_em").notNull().defaultNow(),
});

/** Configurações pessoais (uma linha só, id = 1). */
export const configuracoes = pgTable("configuracoes", {
  id: integer("id").primaryKey().default(1),
  dados: jsonb("dados").$type<Record<string, unknown>>().notNull().default({}),
});

/** Buscas salvas que geram alerta quando aparece lote novo. */
export const buscas = pgTable("buscas", {
  id: serial("id").primaryKey(),
  nome: text("nome").notNull(),
  filtros: jsonb("filtros").$type<Record<string, string>>().notNull().default({}),
  criadoEm: timestamp("criado_em").notNull().defaultNow(),
  vistoEm: timestamp("visto_em").notNull().defaultNow(),
});

/** Registro de cada varredura automática, por fonte. */
export const coletas = pgTable("coletas", {
  id: serial("id").primaryKey(),
  fonte: text("fonte").notNull(),
  inicio: timestamp("inicio").notNull().defaultNow(),
  fim: timestamp("fim"),
  /** rodando | ok | parcial | erro */
  status: text("status").notNull().default("rodando"),
  encontrados: integer("encontrados").notNull().default(0),
  novos: integer("novos").notNull().default(0),
  atualizados: integer("atualizados").notNull().default(0),
  ignorados: integer("ignorados").notNull().default(0),
  erros: jsonb("erros").$type<string[]>().notNull().default([]),
});

/** Respostas da API da FIPE guardadas (a API tem limite diário de consultas). */
export const fipeCache = pgTable("fipe_cache", {
  chave: text("chave").primaryKey(),
  dados: jsonb("dados").notNull(),
  atualizadoEm: timestamp("atualizado_em").notNull().defaultNow(),
});

/** Aparelhos que entram com o rosto ou a digital. Só a chave pública fica aqui; o rosto nunca sai do aparelho. */
export const passkeys = pgTable("passkeys", {
  id: text("id").primaryKey(),
  chavePublica: text("chave_publica").notNull(),
  contador: integer("contador").notNull().default(0),
  transportes: jsonb("transportes").$type<string[]>().notNull().default([]),
  nome: text("nome").notNull(),
  criadoEm: timestamp("criado_em").notNull().defaultNow(),
  usadoEm: timestamp("usado_em"),
});

/** Sessões abertas. Guarda só o hash do código que está no cookie. */
export const sessoes = pgTable("sessoes", {
  hash: text("hash").primaryKey(),
  passkeyId: text("passkey_id")
    .notNull()
    .references(() => passkeys.id, { onDelete: "cascade" }),
  criadaEm: timestamp("criada_em").notNull().defaultNow(),
  expiraEm: timestamp("expira_em").notNull(),
});

/** Links de uso único para cadastrar um aparelho. Guarda só o hash. */
export const convites = pgTable("convites", {
  hash: text("hash").primaryKey(),
  criadoEm: timestamp("criado_em").notNull().defaultNow(),
  expiraEm: timestamp("expira_em").notNull(),
  usadoEm: timestamp("usado_em"),
});

/** Desafios em aberto do cadastro ou da entrada (valem poucos minutos, uma vez só). */
export const desafios = pgTable("desafios", {
  hash: text("hash").primaryKey(),
  desafio: text("desafio").notNull(),
  /** cadastro | entrada */
  tipo: text("tipo").notNull(),
  conviteHash: text("convite_hash"),
  expiraEm: timestamp("expira_em").notNull(),
});

/** Segredos que o próprio sistema cria (ex.: a chave de quem envia carros pelo navegador). */
export const segredos = pgTable("segredos", {
  nome: text("nome").primaryKey(),
  valor: text("valor").notNull(),
  criadoEm: timestamp("criado_em").notNull().defaultNow(),
});

/** Cada lance diferente que a busca viu, para saber por quanto carros parecidos têm saído. */
export const lances = pgTable(
  "lances",
  {
    id: serial("id").primaryKey(),
    loteId: integer("lote_id")
      .notNull()
      .references(() => lotes.id, { onDelete: "cascade" }),
    valor: numeric("valor", { mode: "number" }).notNull(),
    /** Fim do leilão em que o lance foi dado (o mesmo carro pode voltar em outro). */
    dataLeilao: timestamp("data_leilao"),
    vistoEm: timestamp("visto_em").notNull().defaultNow(),
  },
  (t) => [index("lances_lote_idx").on(t.loteId)],
);

/** Aparelhos que recebem avisos. O endereço é o do serviço de avisos do navegador. */
export const avisosAparelhos = pgTable("avisos_aparelhos", {
  endpoint: text("endpoint").primaryKey(),
  p256dh: text("p256dh").notNull(),
  auth: text("auth").notNull(),
  /** Aparelho removido do Radar deixa de receber avisos. */
  passkeyId: text("passkey_id")
    .notNull()
    .references(() => passkeys.id, { onDelete: "cascade" }),
  criadoEm: timestamp("criado_em").notNull().defaultNow(),
});

/** Avisos já mandados, para não repetir. */
export const avisosEnviados = pgTable("avisos_enviados", {
  chave: text("chave").primaryKey(),
  enviadoEm: timestamp("enviado_em").notNull().defaultNow(),
});

export type Lote = typeof lotes.$inferSelect;
export type Coleta = typeof coletas.$inferSelect;
export type NovoLote = typeof lotes.$inferInsert;
export type Processo = typeof processos.$inferSelect;
export type Conferencia = typeof conferencias.$inferSelect;
