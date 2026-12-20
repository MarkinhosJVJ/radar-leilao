import { anos, marcas, modelos, valor, type Opcao, type ValorFipe } from "./fipe";

/**
 * Encontra sozinho o valor FIPE de um lote: marca → modelo mais parecido → ano.
 * O resultado é uma estimativa (a versão exata pode diferir): a tela pede para conferir.
 */
export type AlvoFipe = {
  marca?: string | null;
  modelo?: string | null;
  titulo?: string | null;
  anoModelo?: number | null;
  combustivel?: string | null;
};

const tokens = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/(\d)\.(\d)/g, "$1_$2")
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
export function rankearModelos(lista: Opcao[], modelo: string, titulo = "", combustivel = "", ano?: number | null): Opcao[] {
  const tm = tokens(modelo);
  const base = tm[0];
  if (!base) return [];
  let comBase = lista.map((m) => ({ m, t: tokens(m.nome) })).filter((x) => x.t.includes(base));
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

export async function fipeAutomatica(l: AlvoFipe): Promise<ValorFipe | null> {
  if (!l.marca || !l.modelo || !l.anoModelo) return null;
  cacheMarcas.lista ??= await marcas();
  const marca = escolherMarca(cacheMarcas.lista, l.marca);
  if (!marca) return null;
  if (!cacheModelos.has(marca.codigo)) cacheModelos.set(marca.codigo, await modelos(marca.codigo));
  const candidatos = rankearModelos(
    cacheModelos.get(marca.codigo)!,
    l.modelo,
    l.titulo ?? "",
    l.combustivel ?? "",
    l.anoModelo,
  ).slice(0, 40);
  for (const m of candidatos) {
    const chave = `${marca.codigo}/${m.codigo}`;
    if (!cacheAnos.has(chave)) cacheAnos.set(chave, await anos(marca.codigo, m.codigo));
    const ano = escolherAno(cacheAnos.get(chave)!, l.anoModelo, l.combustivel);
    if (ano) return valor(marca.codigo, m.codigo, ano.codigo);
  }
  return null;
}
