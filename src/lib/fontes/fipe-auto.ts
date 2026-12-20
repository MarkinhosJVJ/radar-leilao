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

export function rankearModelos(lista: Opcao[], modelo: string, titulo = "", combustivel = "", ano?: number | null): Opcao[] {
  const tm = tokens(modelo).filter((x) => !ANTES_DO_MODELO.has(x));
  const todosNomes = lista.map((m) => ({ m, t: tokens(m.nome) }));
  // O nome do modelo é o 1º termo que a FIPE conhece (até o 3º, para pular sobras como "RB").
  const base = tm.slice(0, 3).find((x) => todosNomes.some((n) => n.t.includes(x)));
  if (!base) return [];
  let comBase = todosNomes.filter((x) => x.t.includes(base));
  // Termo forte = a palavra mais rara do modelo que separa uma família (ex.: "evoque" entre os Range Rover).
  const conta = (x: string) => comBase.filter((c) => c.t.includes(x)).length;
  const forte = tm
    .slice(1)
    .filter((x) => /^[a-z]{4,}$/.test(x) && conta(x) > 0 && conta(x) < comBase.length * 0.6)
    .sort((a, b) => conta(a) - conta(b))[0];
  if (forte) comBase = comBase.filter((c) => c.t.includes(forte));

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

  return comBase
    .map(({ m, t }) => {
      const comuns = t.filter((x) => extras.has(x) || x === base).length;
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
  const candidatos = rankearModelos(
    cacheModelos.get(marca.codigo)!,
    l.modelo,
    dicas,
    l.combustivel ?? "",
    grupos[0][0],
  ).slice(0, 40);
  for (const grupo of grupos) {
    const achados: ValorFipe[] = [];
    for (const anoAlvo of grupo) {
      for (const m of candidatos) {
        const chave = `${marca.codigo}/${m.codigo}`;
        if (!cacheAnos.has(chave)) cacheAnos.set(chave, await anos(marca.codigo, m.codigo));
        const ano = escolherAno(cacheAnos.get(chave)!, anoAlvo, l.combustivel);
        if (ano) {
          achados.push(await valor(marca.codigo, m.codigo, ano.codigo));
          break;
        }
      }
    }
    const melhor = maisPerto(achados, l.avaliacao);
    if (melhor) return melhor;
  }
  return null;
}
