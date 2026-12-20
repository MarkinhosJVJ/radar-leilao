import { anos, marcas, modelos, valor, type Opcao, type ValorFipe } from "./fipe";

/**
 * Encontra sozinho o valor FIPE de um lote: marca → modelo mais parecido → ano.
 * O resultado é uma estimativa (a versão exata pode diferir): a tela pede para conferir.
 */
export type AlvoFipe = {
  marca?: string | null;
  modelo?: string | null;
  titulo?: string | null;
  descricao?: string | null;
  anoModelo?: number | null;
  anoFabricacao?: number | null;
  chassi?: string | null;
  combustivel?: string | null;
  /** Avaliação judicial: desempata quando o ano é incerto (ex.: chassi "K" = 1989 ou 2019). */
  avaliacao?: number | null;
};

const tokens = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/(\d)\.(\d)/g, "$1_$2")
    // "F-1000", "F 1000", "S-10" -> "f1000", "s10" (a FIPE e os leiloeiros escrevem de jeitos diferentes).
    .replace(/\b([a-z])[\s-](\d{2,4})\b/g, "$1$2")
    .replace(/(\d)(mt|at|aut|mec)\b/g, "$1 $2")
    .split(/[^a-z0-9_]+/)
    .map((x) => x.replace("_", "."))
    .filter((x) => x.length > 0);

const cacheMarcas: { lista?: Opcao[] } = {};
const cacheModelos = new Map<string, Opcao[]>();
const cacheAnos = new Map<string, Opcao[]>();

export function escolherMarca(lista: Opcao[], marca: string): Opcao | undefined {
  const alvo = tokens(marca).join(" ");
  return (
    lista.find((m) => tokens(m.nome).join(" ") === alvo) ??
    lista.find((m) => ` ${tokens(m.nome).join(" ")} `.includes(` ${alvo} `))
  );
}

/**
 * Ordena modelos da FIPE pela semelhança com o lote. O 1º termo do modelo é obrigatório;
 * termos fortes do modelo (palavras de 4+ letras, como "Evoque") também, quando a FIPE os tem.
 */
/** Palavras que vêm antes do nome do modelo e que a FIPE não usa ("NOVA SAVEIRO"). */
const ANTES_DO_MODELO = new Set(["nova", "novo", "new", "carro", "veiculo", "automovel", "caminhonete", "utilitario"]);

/** Distância de edição (Levenshtein), para erros de digitação no modelo. */
function distancia(a: string, b: string): number {
  const d = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let anterior = d[0];
    d[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const guardado = d[j];
      d[j] = Math.min(d[j] + 1, d[j - 1] + 1, anterior + (a[i - 1] === b[j - 1] ? 0 : 1));
      anterior = guardado;
    }
  }
  return d[b.length];
}

/**
 * @param exigirForte com `false`, não exige a palavra que separa a família (ex.: "adventure"),
 *   para achar nomes que a FIPE abrevia ("Strada Adv/Adv.TRYON").
 */
export function rankearModelos(
  lista: Opcao[],
  modelo: string,
  titulo = "",
  combustivel = "",
  ano?: number | null,
  exigirForte = true,
): Opcao[] {
  const tm = tokens(modelo).filter((x) => !ANTES_DO_MODELO.has(x));
  const todosNomes = lista.map((m) => ({ m, t: tokens(m.nome) }));
  const existe = (x: string) => todosNomes.some((n) => n.t.includes(x));
  // "Cross Fox" -> "crossfox", quando a FIPE escreve junto.
  const junto = tm.length > 1 ? tm[0] + tm[1] : "";
  let base = junto && existe(junto) ? junto : undefined;
  // O nome do modelo é o 1º termo que a FIPE conhece (até o 3º, para pular sobras como "RB").
  base ??= tm.slice(0, 3).find(existe);
  // Erro de digitação ("CURRIER" = Courier): o nome de modelo da FIPE mais parecido, até 2 letras de diferença.
  if (!base && tm[0] && tm[0].length >= 5) {
    const alvo = tm[0];
    base = [...new Set(todosNomes.map((n) => n.t[0]).filter(Boolean))]
      .map((x) => ({ x, d: distancia(x, alvo) }))
      .filter((c) => c.d <= 2 && /^[a-z]/.test(c.x))
      .sort((a, b) => a.d - b.d)[0]?.x;
  }
  if (!base) return [];
  const b = base;
  let comBase = todosNomes.filter((x) => x.t.includes(b));
  // Termo forte = a palavra mais rara do modelo que separa uma família (ex.: "evoque" entre os Range Rover).
  const conta = (x: string) => comBase.filter((c) => c.t.includes(x)).length;
  const forte = tm
    .slice(1)
    .filter((x) => /^[a-z]{4,}$/.test(x) && conta(x) > 0 && conta(x) < comBase.length * 0.6)
    .sort((a, b) => conta(a) - conta(b))[0];
  if (forte && exigirForte) comBase = comBase.filter((c) => c.t.includes(forte));

  const extras = new Set([...tm.slice(1), ...tokens(titulo)]);
  // Dicas que a FIPE escreve de outro jeito.
  const tt = titulo.toLowerCase();
  const c = combustivel.toLowerCase();
  if (/4 portas|4p\b/.test(tt)) ["4p", "5p"].forEach((x) => extras.add(x));
  if (/2 portas|2p\b/.test(tt)) ["2p", "3p"].forEach((x) => extras.add(x));
  if (/diesel/.test(c) || /diesel/.test(tt)) ["diesel", "dies"].forEach((x) => extras.add(x));
  else if (/flex/.test(c) || /flex/.test(tt) || (ano && ano >= 2008)) ["flex", "flexpower", "total"].forEach((x) => extras.add(x));
  const recente = !!ano && ano >= 2010;
  // Câmbio: "MT"/"mec" = manual; "AT"/"aut" = automático.
  const todos = [...tm, ...tokens(titulo)];
  const manual = todos.some((x) => x === "mt" || x === "mec" || x === "manual");
  const automatico = todos.some((x) => x === "at" || x === "aut" || x === "automatico");

  const listaExtras = [...extras];
  // "adv" da FIPE conta como "adventure" do lote (abreviação de 3+ letras).
  const bate = (x: string) =>
    extras.has(x) || x === b || (/^[a-z]{3,}$/.test(x) && listaExtras.some((e) => e.length > x.length && e.startsWith(x)));
  return comBase
    .map(({ m, t }) => {
      const comuns = t.filter(bate).length;
      // Prefere nomes que batem mais termos e que têm menos termos sobrando.
      const ehAut = t.includes("aut") || t.includes("tiptronic");
      const cambio = (manual && ehAut) || (automatico && !ehAut) ? 15 : 0;
      return { m, nota: comuns * 10 - (t.length - comuns) - cambio - (/modelo antigo/i.test(m.nome) && recente ? 30 : 0) };
    })
    .sort((a, b) => b.nota - a.nota || (recente ? Number(b.m.codigo) - Number(a.m.codigo) : 0))
    .map((x) => x.m);
}

export function escolherAno(lista: Opcao[], ano: number, combustivel?: string | null): Opcao | undefined {
  const doAno = lista.filter((a) => a.nome.startsWith(String(ano)));
  if (!doAno.length) return undefined;
  const c = (combustivel ?? "").toLowerCase();
  const quer = /diesel/.test(c) ? /diesel/i : /alcool|etanol/.test(c) ? /[áa]lcool/i : /gasolina|flex/i;
  return doAno.find((a) => quer.test(a.nome)) ?? doAno[0];
}

/** Letras do 10º caractere do chassi (ano do modelo), ciclo de 30 anos a partir de 1980. */
const CODIGO_ANO = "ABCDEFGHJKLMNPRSTVWXY123456789";

/** Anos possíveis do modelo pelo chassi, do mais recente ao mais antigo. */
export function anosDoChassi(chassi: string | null | undefined, anoAtual = new Date().getFullYear()): number[] {
  const c = (chassi ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (c.length !== 17) return [];
  const i = CODIGO_ANO.indexOf(c[9]);
  if (i < 0) return [];
  return [1980 + i + 30, 1980 + i].filter((a) => a >= 1950 && a <= anoAtual);
}

/**
 * Anos a tentar na FIPE, em grupos: primeiro os certos, depois os aproximados.
 * Dentro de um grupo, se mais de um ano existir, fica o valor mais perto da avaliação.
 */
export function gruposDeAnos(l: AlvoFipe, anoAtual = new Date().getFullYear()): number[][] {
  if (l.anoModelo) return [[l.anoModelo], [l.anoModelo - 1, l.anoModelo + 1].filter((a) => a <= anoAtual + 1)];
  if (l.anoFabricacao) return [[l.anoFabricacao + 1, l.anoFabricacao].filter((a) => a <= anoAtual + 1)];
  const doChassi = anosDoChassi(l.chassi, anoAtual);
  return doChassi.length ? [doChassi] : [];
}

/** "marca/modelo VW/GOL CL 1.6 MI," ou "modelo FORD F 1000," na descrição do lote. */
export function modeloDaDescricao(descricao: string | null | undefined): string {
  const d = descricao ?? "";
  const m =
    /marca\s*\/\s*modelo:?\s*[\wÀ-ú.-]+\s*\/\s*([^,;\n]+)/i.exec(d) ?? /\bmodelo:?\s+([^,;\n]+)/i.exec(d);
  return m ? m[1].trim().slice(0, 80) : "";
}

export function maisPerto(valores: ValorFipe[], avaliacao?: number | null): ValorFipe | null {
  if (!valores.length) return null;
  if (!avaliacao) return valores[0];
  return [...valores].sort((a, b) => Math.abs(a.valor - avaliacao) - Math.abs(b.valor - avaliacao))[0];
}

export async function fipeAutomatica(l: AlvoFipe): Promise<ValorFipe | null> {
  const grupos = gruposDeAnos(l);
  if (!l.marca || !l.modelo || !grupos.length) return null;
  cacheMarcas.lista ??= await marcas();
  const marca = escolherMarca(cacheMarcas.lista, l.marca);
  if (!marca) return null;
  if (!cacheModelos.has(marca.codigo)) cacheModelos.set(marca.codigo, await modelos(marca.codigo));
  // Sem os anos do título ("14/15"), que só atrapalham a comparação.
  const dicas = [l.titulo ?? "", modeloDaDescricao(l.descricao)].join(" ").replace(/\b\d{2,4}\s*\/\s*\d{2,4}\b/g, " ");
  const lista = cacheModelos.get(marca.codigo)!;
  const ano0 = grupos[0][0];
  const comb = l.combustivel ?? "";
  // O modelo lido pode vir errado ("cor branca"): tenta também o da descrição e o título.
  const nomes = [l.modelo, modeloDaDescricao(l.descricao), (l.titulo ?? "").replace(new RegExp(l.marca.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "ig"), " ")];
  const nome = nomes.find((n) => n && rankearModelos(lista, n, dicas, comb, ano0).length);
  if (!nome) return null;
  const estritos = rankearModelos(lista, nome, dicas, comb, ano0).slice(0, 40);
  const soltos = rankearModelos(lista, nome, dicas, comb, ano0, false)
    .filter((m) => !estritos.includes(m))
    .slice(0, 40);
  for (const grupo of grupos) {
    for (const candidatos of [estritos, soltos]) {
      const achado = await procurarNoGrupo(marca.codigo, candidatos, grupo, l);
      if (achado) return achado;
    }
  }
  return null;
}

/** Para cada ano do grupo, o 1º candidato que tem o ano; fica o valor mais perto da avaliação. */
async function procurarNoGrupo(marca: string, candidatos: Opcao[], grupo: number[], l: AlvoFipe): Promise<ValorFipe | null> {
  const achados: ValorFipe[] = [];
  for (const anoAlvo of grupo) {
    for (const m of candidatos) {
      const chave = `${marca}/${m.codigo}`;
      if (!cacheAnos.has(chave)) cacheAnos.set(chave, await anos(marca, m.codigo));
      const ano = escolherAno(cacheAnos.get(chave)!, anoAlvo, l.combustivel);
      if (ano) {
        achados.push(await valor(marca, m.codigo, ano.codigo));
        break;
      }
    }
  }
  return maisPerto(achados, l.avaliacao);
}
