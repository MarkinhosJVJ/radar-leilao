import { baixarArquivo } from "./coleta/http";

/** Texto guardado por edital (os editais de carro têm 5 a 20 mil caracteres). */
const MAX_TEXTO = 80_000;

/** Extrai o texto de um PDF. Devolve "" se o PDF for só imagem (escaneado). */
export async function textoDoPdf(bytes: Uint8Array): Promise<string> {
  const { extractText, getDocumentProxy } = await import("unpdf");
  const pdf = await getDocumentProxy(bytes);
  try {
    const { text } = await extractText(pdf, { mergePages: true });
    return text.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim().slice(0, MAX_TEXTO);
  } finally {
    await pdf.cleanup?.();
  }
}

const ehPdf = (b: Uint8Array) => b.length > 4 && b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46; // %PDF

/** Baixa o edital e devolve o texto; null quando o link não é PDF ou o PDF não tem texto. */
export async function lerEdital(url: string): Promise<string | null> {
  const bytes = await baixarArquivo(url);
  if (!ehPdf(bytes)) return null;
  const texto = await textoDoPdf(bytes);
  // PDF escaneado: sem texto legível.
  return texto.replace(/\s/g, "").length > 200 ? texto : null;
}
