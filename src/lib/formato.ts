export const brl = (n: number | null | undefined, casas = 0) =>
  n == null
    ? "—"
    : n.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: casas, minimumFractionDigits: casas });

export const pct = (n: number | null | undefined) => (n == null ? "—" : `${n.toLocaleString("pt-BR", { maximumFractionDigits: 0 })}%`);

export const dataBR = (d: Date | null | undefined, hora = false) =>
  d
    ? d.toLocaleString("pt-BR", {
        timeZone: "America/Sao_Paulo",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        ...(hora ? { hour: "2-digit", minute: "2-digit" } : {}),
      })
    : "—";

/** Para <input type="datetime-local"> no horário de Brasília. */
export const paraInputData = (d: Date | null | undefined) => {
  if (!d) return "";
  const s = new Date(d.getTime() - 3 * 3600_000).toISOString();
  return s.slice(0, 16);
};
