import { sql } from "drizzle-orm";
import { leiloeiros } from "./schema";

/**
 * Leiloeiros com leilões judiciais de veículos do TJSP.
 * `conector` indica qual coletor automático usar (ver src/lib/fontes).
 * Antes de dar lance, confira o site na consulta pública do TJSP:
 * https://www.tjsp.jus.br/auxiliaresjustica/auxiliarjustica/consultapublica
 */
export const LEILOEIROS_INICIAIS = [
  { slug: "mega", nome: "Mega Leilões", site: "https://www.megaleiloes.com.br", conector: "mega" },
  { slug: "lance-judicial", nome: "Lance Judicial (Grupo Lance)", site: "https://www.grupolance.com.br", conector: "lance-judicial" },
  { slug: "leiloes-judiciais", nome: "Leilões Judiciais", site: "https://www.leiloesjudiciais.com.br", conector: null },
  { slug: "zuk", nome: "Portal Zuk", site: "https://www.portalzuk.com.br", conector: "zuk" },
  { slug: "biasi", nome: "Biasi Leilões", site: "https://www.biasileiloes.com.br", conector: null },
  { slug: "freitas", nome: "Freitas Leiloeiro", site: "https://www.freitasleiloeiro.com.br", conector: null },
  { slug: "d1lance", nome: "D1 Lance", site: "https://d1lance.com.br", conector: null },
  { slug: "lance-leiloes", nome: "Lance Leilões", site: "https://www.lanceleiloes.com.br", conector: null },
  { slug: "positivo", nome: "Positivo Leilões", site: "https://www.positivoleiloes.com.br", conector: null },
  { slug: "silva", nome: "Silva Leilões", site: "https://www.silvaleiloes.com.br", conector: null },
  { slug: "segunda-praca", nome: "Segunda Praça", site: "https://www.segundapraca.com.br", conector: null },
  { slug: "sato", nome: "Sato Leilões", site: "https://satoleiloes.com.br", conector: null },
  { slug: "sodre", nome: "Sodré Santoro", site: "https://www.sodresantoro.com.br", conector: "sodre" },
  { slug: "publicjud", nome: "Publicjud (editais do TJSP)", site: "https://www.publicjud.com.br", conector: "publicjud" },
  { slug: "manual", nome: "Importação manual", site: "", conector: null },
] as const;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function semearLeiloeiros(db: any) {
  for (const l of LEILOEIROS_INICIAIS) {
    await db
      .insert(leiloeiros)
      .values({ ...l })
      .onConflictDoUpdate({
        target: leiloeiros.slug,
        set: { nome: sql`excluded.nome`, site: sql`excluded.site`, conector: sql`excluded.conector` },
      });
  }
}
