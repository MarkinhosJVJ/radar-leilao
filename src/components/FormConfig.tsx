"use client";
import { useActionState } from "react";
import { salvarConfiguracoes } from "@/app/acoes";
import type { Config } from "@/lib/raiox";
import { BotaoEnviar } from "./BotaoEnviar";

const CAMPOS: { k: keyof Config; rotulo: string; ajuda: string; grupo: string }[] = [
  { k: "orcamentoMaximo", rotulo: "Orçamento máximo (R$)", ajuda: "Custo total que você aceita pagar. 0 = sem limite.", grupo: "Seu bolso" },
  { k: "entradaDisponivel", rotulo: "Dinheiro para a entrada (R$)", ajuda: "Quanto você tem para entrada + comissão. 0 = sem limite.", grupo: "Seu bolso" },
  { k: "descontoMinimoPct", rotulo: "Desconto mínimo sobre a FIPE (%)", ajuda: "Abaixo disso o lote não fica verde.", grupo: "Critérios" },
  { k: "desconto1aPracaPct", rotulo: "1ª praça: desconto mínimo para aparecer (%)", ajuda: "Lote em 1ª praça aparece no radar com pelo menos este desconto sobre a FIPE. Se a 2ª praça já tem lance mínimo, o desconto é medido sobre ele. 2ª praça, praça única e lotes ainda sem FIPE aparecem sempre.", grupo: "Critérios" },
  { k: "vendaPctFipe", rotulo: "Revenda: quanto da FIPE você consegue (%)", ajuda: "Carro de leilão costuma vender entre 80% e 90% da FIPE.", grupo: "Critérios" },
  { k: "lucroMinimoPct", rotulo: "Judicial: lucro mínimo na revenda (%)", ajuda: "Sobre tudo o que você gastar. Cada risco alto do carro soma 5 pontos, até 35%.", grupo: "Critérios" },
  { k: "comissaoPct", rotulo: "Comissão do leiloeiro (%)", ajuda: "Padrão do TJSP: 5% sobre o lance.", grupo: "Custos" },
  { k: "custoRemocao", rotulo: "Guincho (R$)", ajuda: "Estimativa para tirar o carro do pátio.", grupo: "Custos" },
  { k: "custoTransferencia", rotulo: "Transferência + vistoria (R$)", ajuda: "Taxas do Detran-SP e vistoria.", grupo: "Custos" },
  { k: "custoPreparacao", rotulo: "Preparação para revenda (R$)", ajuda: "Limpeza, pneus, pequenos reparos.", grupo: "Custos" },
  { k: "extraLimiteRevendaPct", rotulo: "Para revender: custo total até (% da FIPE)", ajuda: "Define o lance máximo para revenda.", grupo: "Banco e frota" },
  { k: "extraLimiteUsoPct", rotulo: "Para uso próprio: custo total até (% da FIPE)", ajuda: "Acima disso o carro fica vermelho.", grupo: "Banco e frota" },
  { k: "extraTaxas", rotulo: "Taxas do leiloeiro (R$)", ajuda: "Pátio e documentação. Só vale quando o site não informa o valor.", grupo: "Banco e frota" },
  { k: "extraReparos", rotulo: "Reserva para reparos (R$)", ajuda: "Somada ao custo de todo carro de banco, frota e venda direta.", grupo: "Banco e frota" },
  { k: "extraFrete", rotulo: "Frete de outro estado (R$)", ajuda: "Somado quando o carro está fora de SP.", grupo: "Banco e frota" },
  { k: "diretaLimiteRevendaPct", rotulo: "Para revender: custo total até (% da FIPE)", ajuda: "Maior que no leilão porque o carro não leva marca de leilão.", grupo: "Venda direta" },
  { k: "diretaLimiteUsoPct", rotulo: "Para uso próprio: custo total até (% da FIPE)", ajuda: "Acima disso o carro fica vermelho.", grupo: "Venda direta" },
  { k: "entradaPct", rotulo: "Entrada do parcelamento (%)", ajuda: "Mínimo legal: 25% (art. 895).", grupo: "Parcelamento" },
  { k: "parcelas", rotulo: "Número de parcelas", ajuda: "Máximo legal: 30.", grupo: "Parcelamento" },
];

export function FormConfig({ cfg }: { cfg: Config }) {
  const [estado, acao] = useActionState(salvarConfiguracoes, undefined);
  const grupos = [...new Set(CAMPOS.map((c) => c.grupo))];
  return (
    <form action={acao} className="space-y-6">
      {grupos.map((g) => (
        <fieldset key={g} className="cartao grid gap-4 p-4 sm:grid-cols-2 sm:p-5">
          <legend className="float-left font-titulo text-xl font-bold sm:col-span-2">{g}</legend>
          {CAMPOS.filter((c) => c.grupo === g).map((c) => (
            <div key={c.k}>
              <label className="rotulo" htmlFor={c.k}>{c.rotulo}</label>
              <input id={c.k} name={c.k} inputMode="decimal" defaultValue={cfg[c.k]} className="campo" />
              <p className="mt-1 text-sm text-slate-600">{c.ajuda}</p>
            </div>
          ))}
        </fieldset>
      ))}
      {estado?.erro && <p className="rounded-md bg-ruim-claro p-3 text-ruim">{estado.erro}</p>}
      {estado?.ok && <p className="rounded-md bg-bom-claro p-3 text-bom">{estado.ok}</p>}
      <BotaoEnviar>Salvar ajustes</BotaoEnviar>
    </form>
  );
}
