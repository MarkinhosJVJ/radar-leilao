import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

/** Código aleatório que vai no cookie, no link ou na chave (256 bits). */
export const novoCodigo = () => randomBytes(32).toString("base64url");

/** O banco guarda só o hash: quem ler o banco não consegue entrar. */
export const hashDe = (codigo: string) => createHash("sha256").update(codigo).digest("hex");

/** Compara sem vazar pelo tempo de resposta. */
export function iguais(a: string, b: string): boolean {
  const [x, y] = [Buffer.from(hashDe(a)), Buffer.from(hashDe(b))];
  return timingSafeEqual(x, y);
}
