import { DEGRAU } from "./degrau";
import { grupoLance } from "./grupolance";
import { mega } from "./mega";
import { publicjud } from "./publicjud";
import { sodre } from "./sodre";
import { superbid } from "./superbid";
import { leiloesJudiciais } from "./leiloesjudiciais";
import { SISHP } from "./sishp";
import { SUPA } from "./supaleilao";
import type { Conector } from "./tipos";
import { zuk } from "./zuk";

/**
 * Coletores automáticos. Os sites dos próprios leiloeiros vêm antes do Publicjud,
 * para que o mesmo carro (mesmo chassi/placa) fique com a página mais completa.
 */
export const CONECTORES: Conector[] = [mega, grupoLance, zuk, sodre, superbid, leiloesJudiciais, ...DEGRAU, ...SISHP, ...SUPA, publicjud];

export { DEGRAU, SISHP, SUPA };

/** Plataformas com vários sites que rodam num só agendamento ("busca-degrau", "busca-sishp", "busca-supa"). */
export const GRUPOS: Record<string, Conector[]> = { degrau: DEGRAU, sishp: SISHP, supa: SUPA };
export type { Conector, LoteColetado, Resumo } from "./tipos";
