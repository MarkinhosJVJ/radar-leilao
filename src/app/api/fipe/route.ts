import { anos, marcas, modelos, valor } from "@/lib/fontes/fipe";

/** Proxy da tabela FIPE para o seletor da ficha do lote. */
export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  const marca = p.get("marca");
  const modelo = p.get("modelo");
  const ano = p.get("ano");
  try {
    if (marca && modelo && ano) return Response.json(await valor(marca, modelo, ano));
    if (marca && modelo) return Response.json(await anos(marca, modelo));
    if (marca) return Response.json(await modelos(marca));
    return Response.json(await marcas());
  } catch (e) {
    return Response.json({ erro: `Tabela FIPE indisponível: ${(e as Error).message}` }, { status: 502 });
  }
}
