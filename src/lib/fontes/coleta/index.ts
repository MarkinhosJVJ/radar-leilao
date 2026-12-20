import { grupoLance } from "./grupolance";
import { mega } from "./mega";
import { publicjud } from "./publicjud";
import type { Conector } from "./tipos";
import { zuk } from "./zuk";

/**
 * Coletores automáticos. Os sites dos próprios leiloeiros vêm antes do Publicjud,
 * para que o mesmo carro (mesmo chassi/placa) fique com a página mais completa.
 */
export const CONECTORES: Conector[] = [mega, grupoLance, zuk, publicjud];

export type { Conector, LoteColetado, Resumo } from "./tipos";
