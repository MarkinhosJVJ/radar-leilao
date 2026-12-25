/** Nome curto e limpo do carro, a partir do que o leiloeiro escreveu ("GM/ASTRA HB 4P ADVANTAGE" → "Chevrolet Astra HB 4P Advantage"). */
type Nomes = { titulo: string; marca?: string | null; modelo?: string | null; anoModelo?: number | null; anoFabricacao?: number | null };

/** Siglas de versão que ficam em maiúsculas mesmo com 4 letras ou mais. */
const SIGLAS = /^(awd|gtsi|drive|tfsi|tdci|mpfi|mpi)$/i;

/** Modelos de nome curto que não são sigla. */
const CURTOS = /^(gol|uno|fox|fit|ka|up|kwid|way|bora|polo)$/i;

function caixa(p: string): string {
  if (p.includes("/")) return p.split("/").map(caixa).join("/");
  if (CURTOS.test(p)) return p.charAt(0).toUpperCase() + p.slice(1).toLowerCase();
  // Siglas curtas, números e códigos ficam como estão: "LTZ", "HB20", "1.0L", "XC60".
  if (/\d/.test(p) || SIGLAS.test(p) || p !== p.toUpperCase() || p.length <= 3) return p;
  return p.charAt(0) + p.slice(1).toLowerCase();
}

const arrumar = (s: string) => s.replace(/\s+/g, " ").trim().split(" ").map(caixa).join(" ").replace(/[\s,.;:/|-]+$/, "");

/** Nomes que a leitura automática às vezes pega no lugar do modelo. */
const NAO_E_MODELO = /^(cor|ano|placa|imp|i|veiculo|veículo|carro|lote|automatico|automático)\b/i;

export function tituloLimpo(l: Nomes): string {
  const marca = l.marca?.trim();
  let modelo = (l.modelo ?? "").split(/[,;|]/)[0].trim();
  if (marca && modelo.toLowerCase().startsWith(marca.toLowerCase() + " ")) modelo = modelo.slice(marca.length + 1);
  const serve = marca && modelo.length >= 2 && modelo.length <= 45 && !NAO_E_MODELO.test(modelo);
  const nome = serve
    ? `${marca} ${arrumar(modelo)}`
    : arrumar(l.titulo.replace(/^\s*(lote\s*\d+\s*[|:-]\s*)?((um|uma|01|1)\s+)?(\(\w+\)\s+)?(carro|ve[ií]culo|autom[oó]vel|caminhonete)\b[\s,:-]*/i, ""));
  const ano = l.anoModelo ?? l.anoFabricacao;
  return ano && !nome.includes(String(ano)) ? `${nome} ${ano}` : nome;
}

/** Fotos que são mesmo do carro: fora logos, imagens genéricas e links quebrados. */
export function fotosDoCarro<T extends { url: string }>(fotos: T[]): T[] {
  return fotos.filter((f) => {
    try {
      const u = new URL(f.url);
      return /\.[a-z]{2,}$/i.test(u.hostname) && u.pathname.length > 1 && !/\/comitentes\/|logo|sem[-_]?foto|placeholder|no[-_]?image/i.test(u.pathname);
    } catch {
      return false;
    }
  });
}
