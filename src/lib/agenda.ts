/** Compromisso do leilão para a agenda e texto para mandar no WhatsApp. */

export type Compromisso = { id: number; titulo: string; quando: Date; detalhes: string; local?: string; link?: string | null };

const utc = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const HORA = 3_600_000;

export function linkGoogleAgenda(c: Compromisso): string {
  const p = new URLSearchParams({
    action: "TEMPLATE",
    text: c.titulo,
    dates: `${utc(c.quando)}/${utc(new Date(c.quando.getTime() + HORA))}`,
    details: [c.detalhes, c.link].filter(Boolean).join("\n"),
  });
  if (c.local) p.set("location", c.local);
  return `https://calendar.google.com/calendar/render?${p}`;
}

const escapar = (s: string) => s.replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/([,;])/g, "\\$1");

/** Linha do arquivo .ics tem no máximo 75 bytes; o resto continua na linha de baixo, com um espaço. */
function dobrar(linha: string): string {
  const partes: string[] = [];
  let atual = "";
  let bytes = 0;
  for (const ch of linha) {
    const b = new TextEncoder().encode(ch).length;
    if (bytes + b > 74) {
      partes.push(atual);
      atual = "";
      bytes = 0;
    }
    atual += ch;
    bytes += b;
  }
  return [...partes, atual].join("\r\n ");
}

/** Arquivo de agenda (iPhone, Outlook) com lembretes um dia e uma hora antes. */
export function arquivoAgenda(c: Compromisso, agora = new Date()): string {
  const lembrete = (antes: string) => ["BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${escapar(c.titulo)}`, `TRIGGER:-${antes}`, "END:VALARM"];
  return (
    [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Radar 2a Praca//PT-BR",
      "BEGIN:VEVENT",
      `UID:lote-${c.id}@radar-2a-praca`,
      `DTSTAMP:${utc(agora)}`,
      `DTSTART:${utc(c.quando)}`,
      `DTEND:${utc(new Date(c.quando.getTime() + HORA))}`,
      `SUMMARY:${escapar(c.titulo)}`,
      `DESCRIPTION:${escapar([c.detalhes, c.link].filter(Boolean).join("\n"))}`,
      ...(c.local ? [`LOCATION:${escapar(c.local)}`] : []),
      ...lembrete("P1D"),
      ...lembrete("PT1H"),
      "END:VEVENT",
      "END:VCALENDAR",
    ]
      .map(dobrar)
      .join("\r\n") + "\r\n"
  );
}

export const linkWhatsApp = (texto: string) => `https://wa.me/?text=${encodeURIComponent(texto)}`;
