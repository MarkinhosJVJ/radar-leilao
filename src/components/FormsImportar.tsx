"use client";
import { useActionState } from "react";
import { importarTexto, importarUrl } from "@/app/acoes";
import { BotaoEnviar } from "./BotaoEnviar";

export function FormUrl() {
  const [estado, acao] = useActionState(importarUrl, undefined);
  return (
    <form action={acao} className="space-y-3">
      <div>
        <label className="rotulo" htmlFor="url">Link da página do lote</label>
        <input id="url" name="url" type="url" required placeholder="https://www.leiloeiro.com.br/lote/..." className="campo" />
      </div>
      {estado?.erro && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{estado.erro}</p>}
      <BotaoEnviar carregando="Lendo a página e montando o raio-X…">Importar pelo link</BotaoEnviar>
    </form>
  );
}

export function FormTexto() {
  const [estado, acao] = useActionState(importarTexto, undefined);
  return (
    <form action={acao} className="space-y-3">
      <div>
        <label className="rotulo" htmlFor="texto">Texto do lote (copie tudo da página do leilão)</label>
        <textarea
          id="texto"
          name="texto"
          required
          rows={9}
          className="campo font-mono text-xs"
          placeholder={`Ex.:\nHONDA CITY EXL 2018/2018, placa FJK-3A21, prata, flex\nLocal: Guarulhos/SP\nProcesso 1005113-24.2014.8.26.0099 - 2ª Vara Cível\nAvaliação: R$ 62.000,00\n1º Leilão: 10/12/2026 às 14:00 - R$ 62.000,00\n2º Leilão: 15/01/2027 às 14:00 - R$ 37.200,00`}
        />
      </div>
      <div>
        <label className="rotulo" htmlFor="edital">Trechos do edital (opcional: débitos, pagamento, parcelamento)</label>
        <textarea id="edital" name="edital" rows={4} className="campo font-mono text-xs" />
      </div>
      <div>
        <label className="rotulo" htmlFor="url2">Link do lote (opcional)</label>
        <input id="url2" name="url" type="url" className="campo" />
      </div>
      {estado?.erro && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{estado.erro}</p>}
      <BotaoEnviar carregando="Montando o raio-X…">Analisar texto</BotaoEnviar>
    </form>
  );
}
