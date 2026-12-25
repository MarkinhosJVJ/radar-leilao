"use client";

import { useEffect, useRef } from "react";

/**
 * Script do botão de favoritos: roda na página do Leilão VIP, no navegador da pessoa.
 * Lê os links de lote da página (ou o próprio lote), abre cada um e manda o HTML ao radar.
 */
export function scriptVip(radar: string, chave: string): string {
  const js = `(async()=>{
const R=${JSON.stringify(radar)};
if(!/(^|\\.)leilaovip\\.com\\.br$/.test(location.hostname)){alert('Abra a busca do Leilão VIP (leilaovip.com.br) e clique de novo.');return}
for(let i=0;i<15&&!document.querySelector('a[href*="/evento/anuncio/"]')&&!location.pathname.includes('/evento/anuncio/');i++)await new Promise(r=>setTimeout(r,1000));
let u=[...new Set([...document.querySelectorAll('a[href*="/evento/anuncio/"]')].map(a=>a.href.split('?')[0].split('#')[0]))];
if(!u.length&&location.pathname.includes('/evento/anuncio/'))u=[location.href.split('?')[0]];
if(!u.length){alert('Nenhum lote nesta página.');return}
const b=document.createElement('div');b.style.cssText='position:fixed;top:12px;right:12px;z-index:99999;background:#0f172a;color:#fff;padding:10px 14px;border-radius:8px;font:14px sans-serif';document.body.appendChild(b);
const itens=[];for(let i=0;i<u.length&&i<80;i++){b.textContent='Radar: lendo lote '+(i+1)+' de '+u.length+'…';
try{const h=await(await fetch(u[i],{credentials:'include'})).text();const m=new DOMParser().parseFromString(h,'text/html').querySelector('main');if(m)itens.push({url:u[i],html:m.outerHTML})}catch(e){}
await new Promise(r=>setTimeout(r,400))}
b.textContent='Radar: enviando…';
try{const r=await fetch(R+'/api/receber/vip',{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify({chave:${JSON.stringify(chave)},itens})});const j=await r.json();b.remove();alert('Radar 2ª Praça: '+j.mensagem)}
catch(e){b.remove();alert('Radar: não consegui enviar ('+e.message+').')}
})()`;
  return `javascript:${encodeURIComponent(js.replace(/\n/g, ""))}`;
}

/** Link para arrastar para a barra de favoritos. */
export function FavoritoVip({ chave }: { chave: string }) {
  const ref = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    // React bloqueia "javascript:" no href; o endereço entra depois da montagem.
    ref.current?.setAttribute("href", scriptVip(window.location.origin, chave));
  }, [chave]);
  return (
    <a
      ref={ref}
      onClick={(e) => e.preventDefault()}
      className="inline-flex min-h-11 cursor-grab items-center rounded-md bg-faixa px-4 font-semibold text-asfalto"
      title="Arraste para a barra de favoritos"
    >
      Enviar ao Radar
    </a>
  );
}
