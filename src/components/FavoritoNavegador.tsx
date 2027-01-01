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

/**
 * Botão da venda direta: lê só os cards de carro que já estão na tela (Guari ou Loop) e manda ao radar.
 * Não abre outras páginas nem lê cookies, formulários ou dados da conta.
 */
export function scriptDireta(radar: string, chave: string): string {
  const js = `(async()=>{
const R=${JSON.stringify(radar)};
const guari=/(^|\\.)guariveiculos\\.com\\.br$/.test(location.hostname),loop=/(^|\\.)looprevenda\\.com\\.br$/.test(location.hostname);
if(!guari&&!loop){alert('Abra a Guari (guariveiculos.com.br) ou a Loop (looprevenda.com.br) e clique de novo.');return}
let itens=[];
if(guari){itens=[...document.querySelectorAll('.lote-card')].map(c=>({html:c.outerHTML}))}
else{const m=new Map();const sem=h=>h.split('?')[0].split('#')[0];for(const a of document.querySelectorAll('a[href*="/veiculo/"]')){const u=sem(a.href);const x=m.get(u)||{url:u,texto:''};const t=a.innerText||'';if(t.length>x.texto.length)x.texto=t;const g=a.querySelector('img[src*="vehicle-photos"]');if(g&&!x.foto)x.foto=g.src;const li=a.closest('li');if(li&&[...li.querySelectorAll('a[href*="/veiculo/"]')].every(b=>sem(b.href)===u))x.selos=[...li.querySelectorAll('img[alt]')].map(i=>i.alt).filter(s=>/^(laudo cautelar|ipva)/i.test(s)).join('. ');m.set(u,x)}itens=[...m.values()].filter(x=>x.texto)}
if(!itens.length){alert('Nenhum carro nesta página.');return}
try{const r=await fetch(R+'/api/receber/direta',{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify({chave:${JSON.stringify(chave)},itens:itens.slice(0,200)})});const j=await r.json();alert('Radar 2ª Praça: '+j.mensagem)}
catch(e){alert('Radar: não consegui enviar ('+e.message+').')}
})()`;
  return `javascript:${encodeURIComponent(js.replace(/\n/g, ""))}`;
}

/**
 * Botão da Sodré: roda na lista de lotes (www.sodresantoro.com.br), rola a página para carregar os
 * cartões e manda ao radar o link, o texto e a foto de cada um. Não abre outras páginas nem lê dados da conta.
 */
export function scriptSodre(radar: string, chave: string): string {
  const js = `(async()=>{
const R=${JSON.stringify(radar)};
if(!/(^|\\.)sodresantoro\\.com\\.br$/.test(location.hostname)||!/\\/(judiciais|veiculos)\\/lotes/.test(location.pathname)){alert('Abra a lista de carros da Sodré (link na página Coletas do Radar) e clique de novo.');return}
const p=ms=>new Promise(r=>setTimeout(r,ms));const q=()=>document.querySelectorAll('a[href*="/lote/"]');
for(let i=0;i<20&&!q().length;i++)await p(1000);
let n=-1;for(let i=0;i<15&&q().length!==n;i++){n=q().length;window.scrollTo(0,document.body.scrollHeight);await p(1500)}
const m=new Map();for(const a of q()){const u=a.href.split('?')[0].split('#')[0];const t=a.innerText||'';const x=m.get(u);if(!x||t.length>x.texto.length)m.set(u,{href:u,texto:t,foto:a.querySelector('img')?.getAttribute('src')||undefined})}
const cartoes=[...m.values()].filter(c=>c.texto);
if(!cartoes.length){alert('Nenhum lote nesta página.');return}
const b=document.createElement('div');b.style.cssText='position:fixed;top:12px;right:12px;z-index:99999;background:#0f172a;color:#fff;padding:10px 14px;border-radius:8px;font:14px sans-serif';b.textContent='Radar: enviando '+cartoes.length+' lotes… (leva até 3 minutos)';document.body.appendChild(b);
try{const r=await fetch(R+'/api/receber/sodre',{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify({chave:${JSON.stringify(chave)},cartoes:cartoes.slice(0,200)})});const j=await r.json();b.remove();alert('Radar 2ª Praça: '+j.mensagem)}
catch(e){b.remove();try{await navigator.clipboard.writeText(JSON.stringify(cartoes.slice(0,200)));alert('O site da Sodré não deixou enviar direto. Os lotes foram copiados: abra Coletas no Radar e cole no quadro da Sodré.')}catch(x){alert('Radar: não consegui enviar ('+e.message+').')}}
})()`;
  return `javascript:${encodeURIComponent(js.replace(/\n/g, ""))}`;
}

export function FavoritoSodre({ chave }: { chave: string }) {
  return <Favorito chave={chave} script={scriptSodre} rotulo="Sodré ao Radar" />;
}

export function FavoritoVip({ chave }: { chave: string }) {
  return <Favorito chave={chave} script={scriptVip} rotulo="Enviar ao Radar" />;
}

export function FavoritoDireta({ chave }: { chave: string }) {
  return <Favorito chave={chave} script={scriptDireta} rotulo="Venda direta ao Radar" />;
}

/** Link para arrastar para a barra de favoritos. */
function Favorito({ chave, script, rotulo }: { chave: string; script: (radar: string, chave: string) => string; rotulo: string }) {
  const ref = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    // React bloqueia "javascript:" no href; o endereço entra depois da montagem.
    ref.current?.setAttribute("href", script(window.location.origin, chave));
  }, [chave, script]);
  return (
    <a
      ref={ref}
      onClick={(e) => e.preventDefault()}
      className="inline-flex min-h-11 cursor-grab items-center rounded-md bg-faixa px-4 font-semibold text-asfalto"
      title="Arraste para a barra de favoritos"
    >
      {rotulo}
    </a>
  );
}
