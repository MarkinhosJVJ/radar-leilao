/**
 * Pooler do Supabase: a porta 5432 (modo sessão) prende uma das 15 conexões por instância do servidor,
 * mesmo parada, e o site cai quando elas acabam. A 6543 (modo transação) compartilha as conexões.
 */
export function urlDoPooler(url: string): URL {
  const u = new URL(url);
  // sslmode na URL sobrepõe o objeto ssl no node-postgres; o SSL é definido à parte.
  u.searchParams.delete("sslmode");
  if (u.hostname.endsWith(".pooler.supabase.com") && (u.port === "5432" || !u.port)) u.port = "6543";
  return u;
}
