/** Minúsculas, sem acentos e com espaços normalizados: base para as regras de texto. */
export function normalizar(s: string | null | undefined): string {
  return (s ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** Recorta um trecho do texto (já normalizado) em volta de uma posição. */
export function trecho(texto: string, indice: number, raio = 70): string {
  const ini = Math.max(0, indice - raio);
  const fim = Math.min(texto.length, indice + raio);
  return (ini > 0 ? "…" : "") + texto.slice(ini, fim).trim() + (fim < texto.length ? "…" : "");
}
