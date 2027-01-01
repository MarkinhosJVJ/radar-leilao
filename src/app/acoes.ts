"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { receberSodre, varrer } from "@/lib/coleta";
import { cartoesValidos } from "@/lib/fontes/coleta/sodre-cartoes";
import {
  atualizarLote,
  atualizarProcesso,
  criarLote,
  excluirLote,
  getConfig,
  idLeiloeiro,
  leiloeiroPorUrl,
  obterLote,
  salvarConferencia,
  salvarConfig,
} from "@/lib/dados";
import type { AjustesLote, ItemConferencia, NovoLote } from "@/lib/db/schema";
import { dinheiro, extrairDoTexto } from "@/lib/importar/extrair";
import { importarDeUrl } from "@/lib/importar/url";
import { CONFIG_PADRAO, type Config } from "@/lib/raiox";
import { lerReais } from "@/lib/raiox/lance";
import { exigirSessao } from "@/lib/seguranca/sessao";

export type EstadoForm = { erro?: string; ok?: string } | undefined;

const txt = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === "string" && v.trim() ? v.trim() : null;
};
const num = (f: FormData, k: string) => {
  const v = txt(f, k);
  if (v == null) return null;
  const n = /,/.test(v) ? dinheiro(v) : Number(v.replace(/[^\d.-]/g, ""));
  return n != null && Number.isFinite(n) ? n : null;
};
const int = (f: FormData, k: string) => {
  const n = num(f, k);
  return n == null ? null : Math.round(n);
};
/** datetime-local vem sem fuso: tratamos como horário de Brasília. */
const data = (f: FormData, k: string) => {
  const v = txt(f, k);
  return v ? new Date(`${v}:00-03:00`) : null;
};
const tri = (f: FormData, k: string) => {
  const v = txt(f, k);
  return v === "sim" ? true : v === "nao" ? false : null;
};

async function aposCriar(id: number, processo?: string | null) {
  if (processo) await atualizarProcesso(processo).catch(() => null);
  revalidatePath("/");
  redirect(`/lote/${id}`);
}

export async function importarTexto(_: EstadoForm, f: FormData): Promise<EstadoForm> {
  await exigirSessao();
  const texto = txt(f, "texto");
  if (!texto) return { erro: "Cole o texto do lote." };
  const edital = txt(f, "edital");
  const e = extrairDoTexto(`${texto}\n${edital ?? ""}`);
  const url = txt(f, "url");
  const id = await criarLote({
    ...e,
    titulo: e.titulo ?? "Lote sem título",
    descricao: texto,
    textoEdital: edital,
    url,
    leiloeiroId: url ? await leiloeiroPorUrl(url) : await idLeiloeiro("manual"),
    idExterno: url ?? undefined,
  });
  await aposCriar(id, e.processo);
}

export async function importarUrl(_: EstadoForm, f: FormData): Promise<EstadoForm> {
  await exigirSessao();
  const url = txt(f, "url");
  if (!url || !/^https?:\/\//.test(url)) return { erro: "Cole o link completo do lote (começando com https://)." };
  let r;
  try {
    r = await importarDeUrl(url);
  } catch (e) {
    return {
      erro: `Não consegui abrir esse link (${(e as Error).message}). Copie o texto da página e use a importação por texto.`,
    };
  }
  const id = await criarLote({
    ...r,
    titulo: r.titulo ?? "Lote sem título",
    leiloeiroId: await leiloeiroPorUrl(url),
    idExterno: url,
  });
  await aposCriar(id, r.processo);
}

export async function salvarDadosLote(id: number, f: FormData) {
  await exigirSessao();
  const dados: Partial<NovoLote> = {
    titulo: txt(f, "titulo") ?? "Lote sem título",
    marca: txt(f, "marca"),
    modelo: txt(f, "modelo"),
    anoFabricacao: int(f, "anoFabricacao"),
    anoModelo: int(f, "anoModelo"),
    placa: txt(f, "placa")?.toUpperCase() ?? null,
    chassi: txt(f, "chassi")?.toUpperCase() ?? null,
    renavam: txt(f, "renavam"),
    km: int(f, "km"),
    cidade: txt(f, "cidade"),
    uf: txt(f, "uf")?.toUpperCase() ?? null,
    localGuarda: txt(f, "localGuarda"),
    processo: txt(f, "processo"),
    vara: txt(f, "vara"),
    avaliacao: num(f, "avaliacao"),
    data1aPraca: data(f, "data1aPraca"),
    lanceMinimo1a: num(f, "lanceMinimo1a"),
    data2aPraca: data(f, "data2aPraca"),
    lanceMinimo2a: num(f, "lanceMinimo2a"),
    lanceAtual: num(f, "lanceAtual"),
    comissaoPct: num(f, "comissaoPct"),
    aceitaParcelamento: tri(f, "aceitaParcelamento"),
    url: txt(f, "url"),
    editalUrl: txt(f, "editalUrl"),
    descricao: txt(f, "descricao"),
    textoEdital: txt(f, "textoEdital"),
    situacao: txt(f, "situacao") ?? "aberto",
    anotacoes: txt(f, "anotacoes"),
  };
  const fipe = num(f, "fipeValor");
  dados.fipeValor = fipe;
  if (fipe == null) dados.fipeCodigo = null;
  const antes = (await obterLote(id))?.lote;
  if (antes) {
    // Valor digitado por você não é trocado pela atualização mensal.
    if (fipe != null && fipe !== antes.fipeValor) Object.assign(dados, { fipeAuto: false, fipeMinimo: null, fipeMaximo: null });
    // Corrigiu o carro: a FIPE achada pelo sistema é procurada de novo.
    else if (antes.fipeAuto && (["marca", "modelo", "anoModelo", "anoFabricacao"] as const).some((k) => dados[k] !== antes[k])) dados.fipeTentadaEm = null;
  }
  await atualizarLote(id, dados);
  if (dados.processo) await atualizarProcesso(dados.processo).catch(() => null);
  revalidatePath(`/lote/${id}`);
  revalidatePath("/");
}

export async function salvarAjustes(id: number, f: FormData) {
  await exigirSessao();
  const ajustes: AjustesLote = {};
  // A mesma leitura da tela: "12.500" é doze mil e quinhentos.
  const reais = (k: string) => lerReais(txt(f, k) ?? "");
  const lance = reais("lancePretendido");
  if (lance) ajustes.lancePretendido = lance;
  const deb = reais("debitos");
  if (deb != null) ajustes.debitos = deb;
  const ficam = tri(f, "debitosFicam");
  if (ficam != null) ajustes.debitosFicam = ficam;
  const rem = reais("remocao");
  if (rem != null) ajustes.remocao = rem;
  const venda = reais("vendaEstimada");
  if (venda) ajustes.vendaEstimada = venda;
  const consertos = reais("consertos");
  if (consertos != null) ajustes.consertos = consertos;
  const lucro = num(f, "lucroPct");
  if (lucro != null) ajustes.lucroPct = Math.min(100, Math.max(0, lucro));
  // O preço final tem formulário próprio: não se perde ao salvar a simulação.
  const final = (await obterLote(id))?.lote.ajustes?.precoFinal;
  if (final) ajustes.precoFinal = final;
  await atualizarLote(id, { ajustes });
  revalidatePath(`/lote/${id}`);
  revalidatePath("/");
}

/** Depois do leilão: por quanto o carro saiu (vazio apaga). */
export async function salvarPrecoFinal(id: number, f: FormData) {
  await exigirSessao();
  const lote = (await obterLote(id))?.lote;
  if (!lote) return;
  const ajustes: AjustesLote = { ...lote.ajustes };
  const valor = lerReais(txt(f, "precoFinal") ?? "");
  if (valor) ajustes.precoFinal = valor;
  else delete ajustes.precoFinal;
  await atualizarLote(id, { ajustes });
  revalidatePath(`/lote/${id}`);
  revalidatePath("/");
}

export async function atualizarProcessoDoLote(id: number) {
  await exigirSessao();
  const r = await obterLote(id);
  if (r?.lote.processo) await atualizarProcesso(r.lote.processo);
  revalidatePath(`/lote/${id}`);
  revalidatePath("/");
}

export async function definirFipe(
  id: number,
  v: { valor: number; codigoFipe: string; modelo: string; mesReferencia: string },
) {
  await exigirSessao();
  await atualizarLote(id, {
    fipeValor: v.valor,
    fipeCodigo: v.codigoFipe,
    fipeModelo: v.modelo,
    fipeReferencia: v.mesReferencia,
    fipeAuto: false,
    fipeMinimo: null,
    fipeMaximo: null,
  });
  revalidatePath(`/lote/${id}`);
  revalidatePath("/");
}

/** Recebe o valor final (e não "inverta"), para dois toques seguidos não se atropelarem. */
export async function marcarFavorito(id: number, favorito: boolean) {
  await exigirSessao();
  await atualizarLote(id, { favorito: favorito === true });
  for (const p of [`/lote/${id}`, "/", "/banco-e-frota", "/venda-direta", "/favoritos"]) revalidatePath(p);
}

export async function salvarChecklist(id: number, itens: ItemConferencia[], conferido: boolean) {
  await exigirSessao();
  await salvarConferencia(id, itens, conferido);
  revalidatePath(`/lote/${id}`);
  revalidatePath("/");
}

export async function apagarLote(id: number) {
  await exigirSessao();
  await excluirLote(id);
  revalidatePath("/");
  redirect("/");
}

export async function salvarConfiguracoes(_: EstadoForm, f: FormData): Promise<EstadoForm> {
  await exigirSessao();
  const atual = await getConfig();
  const novo = { ...atual };
  for (const k of Object.keys(CONFIG_PADRAO) as (keyof Config)[]) {
    const n = num(f, k);
    if (n != null) novo[k] = n;
  }
  if (novo.parcelas < 1 || novo.parcelas > 30) return { erro: "O art. 895 permite no máximo 30 parcelas." };
  if (novo.entradaPct < 25) return { erro: "A entrada mínima pelo art. 895 é de 25%." };
  await salvarConfig(novo);
  revalidatePath("/", "layout");
  return { ok: "Configurações salvas." };
}

/** Botão da aba "Banco e frota": busca só essas fontes (cabe no tempo da função). */
export async function buscarBancoEFrota() {
  await exigirSessao();
  after(() =>
    varrer({ fontes: ["extra"], prazoMs: 270_000, log: (m) => console.log(`[coleta] ${m}`) })
      .then(() => revalidatePath("/", "layout"))
      .catch((e) => console.error("[coleta]", e)),
  );
  redirect("/coletas?iniciada=1");
}

/** Botão da aba "Venda direta": lê a vitrine da Guari. */
export async function buscarVendaDireta() {
  await exigirSessao();
  after(() =>
    varrer({ fontes: ["direta"], prazoMs: 270_000, log: (m) => console.log(`[coleta] ${m}`) })
      .then(() => revalidatePath("/", "layout"))
      .catch((e) => console.error("[coleta]", e)),
  );
  redirect("/coletas?iniciada=1");
}

/** Botão "Buscar agora": dispara a varredura em segundo plano e abre a tela de status. */
/** Plano B do favorito da Sodré: os cartões copiados, colados na página Coletas. */
export async function colarSodre(f: FormData) {
  await exigirSessao();
  let brutos: unknown = [];
  try {
    brutos = JSON.parse(txt(f, "cartoes") ?? "[]");
  } catch {
    redirect("/coletas?sodre=invalido");
  }
  const cartoes = cartoesValidos(Array.isArray(brutos) ? brutos.slice(0, 200) : []);
  if (!cartoes.length) redirect("/coletas?sodre=vazio");
  after(() =>
    receberSodre(cartoes)
      .then(() => revalidatePath("/", "layout"))
      .catch((e) => console.error("[sodre]", e)),
  );
  redirect("/coletas?sodre=recebido");
}

export async function buscarAgora() {
  await exigirSessao();
  after(() =>
    varrer({ log: (m) => console.log(`[coleta] ${m}`) })
      .then(() => revalidatePath("/", "layout"))
      .catch((e) => console.error("[coleta]", e)),
  );
  redirect("/coletas?iniciada=1");
}
