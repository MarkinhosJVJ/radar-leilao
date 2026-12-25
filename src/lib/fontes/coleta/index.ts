import { guari } from "./direta";
import { DEGRAU } from "./degrau";
import { grupoLance } from "./grupolance";
import { mega } from "./mega";
import { publicjud } from "./publicjud";
import { sodre } from "./sodre";
import { sodreExtra } from "./sodre-extra";
import { superbid } from "./superbid";
import { superbidExtra } from "./superbid-extra";
import { leiloesJudiciais } from "./leiloesjudiciais";
import { SISHP } from "./sishp";
import { SUPA } from "./supaleilao";
import type { Conector } from "./tipos";
import { zuk } from "./zuk";

/** Leilões que não são judiciais: carros de banco e de frota de empresa (aba "Banco e frota"). */
export const EXTRA: Conector[] = [sodreExtra, superbidExtra];

/** Venda sem leilão (aba "Venda direta"). A Loop barra robôs: entra só pelo favorito. */
export const DIRETA: Conector[] = [guari];

/**
 * Coletores automáticos. Os sites dos próprios leiloeiros vêm antes do Publicjud,
 * para que o mesmo carro (mesmo chassi/placa) fique com a página mais completa.
 */
export const CONECTORES: Conector[] = [mega, grupoLance, zuk, sodre, superbid, leiloesJudiciais, ...DEGRAU, ...SISHP, ...SUPA, publicjud, ...EXTRA, ...DIRETA];

export { DEGRAU, SISHP, SUPA };

/** Plataformas com vários sites que rodam num só agendamento ("busca-degrau", "busca-sishp", "busca-supa"). */
export const GRUPOS: Record<string, Conector[]> = { degrau: DEGRAU, sishp: SISHP, supa: SUPA, extra: EXTRA, direta: DIRETA };
export type { Conector, LoteColetado, Resumo } from "./tipos";
