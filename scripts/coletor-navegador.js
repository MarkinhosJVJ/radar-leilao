// Roda na página de um leiloeiro da lista SITES_ITEM (src/lib/fontes/navegador.ts), no Chrome da pessoa.
// A tarefa agendada do Claude abre o site e executa este código; ele lê /lotes/veiculo, abre cada lote
// e manda o texto ao radar (/api/receber/navegador). Devolve um resumo curto.
// Troque CHAVE_DE_ENVIO pela chave guardada na tarefa (tabela segredos, "envio-navegador"). Nunca grave a chave no repositório.
(async () => {
  const CHAVE = "CHAVE_DE_ENVIO";
  const R = "https://radar-leilao-iota.vercel.app";
  const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
  const pagina = async (u) => new DOMParser().parseFromString(await (await fetch(u, { credentials: "include" })).text(), "text/html");
  const busca = await pagina("/lotes/veiculo");
  if (!/Busca de Ve/i.test(busca.title)) return `${location.host}: sem busca de veículos`;
  const total = Number((busca.body.innerText || busca.body.textContent).match(/Total (\d+) Lotes?/)?.[1] ?? 0);
  const links = new Set();
  const juntar = (d) => d.querySelectorAll('a[href*="/item/"]').forEach((a) => {
    const p = new URL(a.getAttribute("href"), location.href).pathname;
    if (/^\/item\/\d+\/detalhes\/?$/.test(p)) links.add(location.origin + p);
  });
  juntar(busca);
  // Páginas seguintes da busca, se houver.
  const outras = [...new Set([...busca.querySelectorAll("a[href]")]
    .map((a) => new URL(a.getAttribute("href"), location.href))
    .filter((u) => u.pathname.startsWith("/lotes/veiculo") && u.search)
    .map((u) => u.href))].slice(0, 10);
  for (const u of outras) { if (links.size >= total) break; try { juntar(await pagina(u)); } catch {} await pausa(300); }
  if (!links.size) return `${location.host}: 0 lotes de veículo`;

  const itens = [];
  const caixa = document.createElement("div");
  caixa.style.cssText = "position:absolute;left:-99999px;top:0;width:1200px";
  document.body.appendChild(caixa);
  for (const url of [...links].slice(0, 80)) {
    try {
      const html = await (await fetch(url, { credentials: "include" })).text();
      const d = new DOMParser().parseFromString(html, "text/html");
      d.querySelectorAll("script,style,noscript,iframe,svg").forEach((e) => e.remove());
      caixa.innerHTML = d.body.innerHTML;
      const texto = caixa.innerText;
      const fotos = [...new Set(html.match(/\/bens\/[^'")\s]+\/img-[^'")\s]+\.(?:jpe?g|png|webp)/gi) || [])];
      const edital = [...d.querySelectorAll("a[href]")].find((a) => /edital/i.test(a.textContent))?.getAttribute("href");
      itens.push({ url, texto, fotos, edital });
    } catch {}
    await pausa(400);
  }
  caixa.remove();
  const r = await fetch(R + "/api/receber/navegador", {
    method: "POST",
    headers: { "Content-Type": "text/plain" },
    body: JSON.stringify({ chave: CHAVE, itens }),
  });
  const j = await r.json().catch(() => ({}));
  return `${location.host}: ${links.size}/${total} lotes; radar ${r.status}: ${j.mensagem ?? ""}`.slice(0, 900);
})();
