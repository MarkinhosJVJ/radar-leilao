import type { Extraido } from "@/lib/importar/extrair";
import type { Origem } from "./comitente";

/** O que a listagem de um leiloeiro já mostra de cada lote (antes de abrir a página). */
export type Resumo = {
  idExterno: string;
  url: string;
  titulo: string;
  judicial: boolean;
  /** Carro de banco ou de frota (aba própria), fora de processo judicial. */
  extrajudicial?: boolean;
  /** Aceita carro guardado em outro estado (padrão: só SP). */
  foraDeSP?: boolean;
  cidade?: string;
  uf?: string;
  foto?: string;
  /** Datas e valores das praças, quando aparecem na listagem. */
  campos?: Extraido;
};

/** Lote completo, pronto para gravar. */
export type LoteColetado = {
  idExterno: string;
  url: string;
  titulo: string;
  descricao: string;
  textoEdital?: string;
  fotos: string[];
  editalUrl?: string;
  localGuarda?: string;
  campos: Extraido;
  /** Taxas fixas (R$) que o site cobra além da comissão, em leilão judicial. */
  taxas?: number;
  /** Preenchido só em leilão extrajudicial: quem vende e as taxas fixas que o site informa (R$). */
  extrajudicial?: { origem: Origem; comitente: string; taxas?: number };
  /** Preenchido só em venda direta (sem leilão). Sem `comprador` = o site não diz quem pode comprar. */
  direta?: { comprador?: "cpf" | "cnpj"; comitente?: string };
  /** Para agregadores (Publicjud): o leiloeiro de verdade do lote. */
  leiloeiro?: { slug: string; nome: string; site: string };
};

/** Um coletor automático de um site de leilões. */
export type Conector = {
  slug: string;
  nome: string;
  site: string;
  /** Lista os lotes de carros abertos no site. */
  listar(): Promise<Resumo[]>;
  /** Abre a página do lote (ou edital) e devolve o(s) veículo(s). */
  detalhar(r: Resumo): Promise<LoteColetado[]>;
};
