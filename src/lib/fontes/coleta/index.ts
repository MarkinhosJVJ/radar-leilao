import { DEGRAU } from "./degrau";
import { grupoLance } from "./grupolance";
import { mega } from "./mega";
import { publicjud } from "./publicjud";
import { sodre } from "./sodre";
import { superbid } from "./superbid";
import { leiloesJudiciais } from "./leiloesjudiciais";
import type { Conector } from "./tipos";
import { zuk } from "./zuk";

/**
 * Coletores automáticos. Os sites dos próprios leiloeiros vêm antes do Publicjud,
 * para que o mesmo carro (mesmo chassi/placa) fique com a página mais completa.
 */
export const CONECTORES: Conector[] = [mega, grupoLance, zuk, sodre, superbid, leiloesJudiciais, ...DEGRAU, publicjud];

export { DEGRAU };
export type { Conector, LoteColetado, Resumo } from "./tipos";
