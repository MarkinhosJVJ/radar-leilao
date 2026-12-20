/** O que não dá para automatizar 100%: a ficha guia a pessoa e guarda o resultado. */
export type ItemChecklist = { id: string; titulo: string; como: string; link?: string };

export const CHECKLIST: ItemChecklist[] = [
  {
    id: "leiloeiro-oficial",
    titulo: "Leiloeiro é oficial e o site é o verdadeiro",
    como: "Procure o nome do leiloeiro na consulta pública do TJSP e confira se o endereço do site é exatamente o mesmo.",
    link: "https://www.tjsp.jus.br/auxiliaresjustica/auxiliarjustica/consultapublica",
  },
  {
    id: "edital-lido",
    titulo: "Edital lido por inteiro",
    como: "Confirme no edital: lance mínimo da 2ª praça, comissão, prazo de pagamento, parcelamento e quem paga os débitos.",
  },
  {
    id: "ipva",
    titulo: "IPVA consultado pelo RENAVAM",
    como: "Consulte os débitos de IPVA na Secretaria da Fazenda de SP com o RENAVAM do edital.",
    link: "https://www.ipva.fazenda.sp.gov.br/IPVANET_Consulta/Consulta.aspx",
  },
  {
    id: "multas-restricoes",
    titulo: "Multas e restrições no Detran-SP",
    como: "Consulte multas, licenciamento e restrições (furto, RENAJUD, alienação) pela placa e RENAVAM.",
    link: "https://www.detran.sp.gov.br",
  },
  {
    id: "processo-lido",
    titulo: "Últimas decisões do processo lidas",
    como: "Abra o processo e leia as últimas decisões: veja se há acordo, recurso ou pedido de suspensão do leilão.",
  },
  {
    id: "visita",
    titulo: "Carro visto (ou fotos conferidas)",
    como: "Se a visitação for permitida, vá ao pátio ou mande alguém de confiança. Confira chassi, motor e estado geral.",
  },
  {
    id: "dinheiro",
    titulo: "Dinheiro separado",
    como: "Tenha entrada + comissão disponíveis no prazo do edital (normalmente 24 h após o leilão).",
  },
];
