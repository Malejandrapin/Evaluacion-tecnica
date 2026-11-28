import { ErrorConsultaMovimientos } from '../domain/errores-consulta';
import { PaginaMovimientos } from '../domain/pagina-movimientos';

export const MAX_DIAS_RANGO = 31;
export const LIMITE_POR_DEFECTO = 100;
export const LIMITE_MINIMO = 1;
export const LIMITE_MAXIMO = 500;
export const TEXTO_LONGITUD_MINIMA = 3;
export const DESDE_POR_DEFECTO = '2026-11-01';
export const HASTA_POR_DEFECTO = '2026-11-20';

export interface ConsultaMovimientos {
  readonly cuentaId: string;
  readonly desde: string; // AAAA-MM-DD
  readonly hasta: string; // AAAA-MM-DD
  readonly texto: string | null;
  readonly cursor: string | null;
  readonly limite: number;
}

export type ResultadoConsulta =
  | { readonly tipo: 'exitoso'; readonly pagina: PaginaMovimientos }
  | { readonly tipo: 'vacio'; readonly pagina: PaginaMovimientos };

const MS_POR_DIA = 86_400_000;

/** Devuelve el día (UTC) como número de milisegundos, o null si no es una fecha real AAAA-MM-DD. */
function parsearDia(valor: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor);
  if (!m) return null;
  const [anio, mes, dia] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const ms = Date.UTC(anio, mes - 1, dia);
  const f = new Date(ms);
  if (f.getUTCFullYear() !== anio || f.getUTCMonth() !== mes - 1 || f.getUTCDate() !== dia) {
    return null;
  }
  return ms;
}

function invalido(): never {
  throw new ErrorConsultaMovimientos({ tipo: 'PARAMETRO_INVALIDO' });
}

/**
 * Completa los valores por defecto y valida los parámetros.
 * Lanza `ErrorConsultaMovimientos` con `PARAMETRO_INVALIDO` si alguno no es válido.
 */
export function normalizarConsulta(
  parcial: Partial<ConsultaMovimientos> & { cuentaId: string },
): ConsultaMovimientos {
  const desde = parcial.desde ?? DESDE_POR_DEFECTO;
  const hasta = parcial.hasta ?? HASTA_POR_DEFECTO;
  const limite = parcial.limite ?? LIMITE_POR_DEFECTO;
  const texto = parcial.texto === undefined || parcial.texto === '' ? null : parcial.texto;
  const cursor = parcial.cursor ?? null;

  if (!parcial.cuentaId) invalido();

  const msDesde = parsearDia(desde);
  const msHasta = parsearDia(hasta);
  if (msDesde === null || msHasta === null || msDesde > msHasta) invalido();
  if ((msHasta - msDesde) / MS_POR_DIA > MAX_DIAS_RANGO) invalido();

  if (!Number.isInteger(limite) || limite < LIMITE_MINIMO || limite > LIMITE_MAXIMO) invalido();

  if (texto !== null && texto.length < TEXTO_LONGITUD_MINIMA) invalido();

  return { cuentaId: parcial.cuentaId, desde, hasta, texto, cursor, limite };
}
