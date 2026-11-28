import type { Movimiento } from '../../features/movimientos/domain/movimiento';
import type { Escenario } from '../escenarios';
import { consultar, decodificarCursor } from '../movimientos-repositorio';
import type { RespuestaSimulada } from '../respuesta-simulada';

export const CUENTA_SIMULADA = 'CC-0001-4471';
const LIMITE_POR_DEFECTO = 100;
const LIMITE_MAXIMO = 500;
const MAX_DIAS_RANGO = 31;
const RETRASO_CARGA_MS = 8000;
const DIA_CONSOLIDACION = '2026-11-19';
const MS_POR_DIA = 24 * 60 * 60 * 1000;

export interface SolicitudMovimientos {
  readonly cuentaId: string;
  readonly query: Readonly<Record<string, string | undefined>>;
}

function error(estado: number, codigo: string, retrasoMs = 0): RespuestaSimulada {
  return { estado, cabeceras: {}, cuerpo: { codigo }, retrasoMs };
}

const parametroInvalido = (): RespuestaSimulada => error(400, 'PARAMETRO_INVALIDO');

/** Devuelve los ms UTC de una fecha AAAA-MM-DD de calendario válida, o null. */
function parsearFecha(valor: string | undefined): number | null {
  if (valor === undefined || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) return null;
  const [anio, mes, dia] = valor.split('-').map(Number);
  const ms = Date.UTC(anio, mes - 1, dia);
  const fecha = new Date(ms);
  return fecha.getUTCFullYear() === anio &&
    fecha.getUTCMonth() === mes - 1 &&
    fecha.getUTCDate() === dia
    ? ms
    : null;
}

function respuestaDeEscenarioDeError(escenario: Escenario): RespuestaSimulada | null {
  switch (escenario) {
    case 'sin-permiso':
      return error(403, 'SIN_PERMISO_CUENTA');
    case 'no-disponible':
      return error(503, 'SERVICIO_NO_DISPONIBLE');
    case 'parametro-invalido':
      return parametroInvalido();
    default:
      return null;
  }
}

/**
 * Handler puro de GET /cuentas/{cuentaId}/movimientos.
 * La sesión, el límite y la cabecera de éxito pertenecen al enrutador común.
 */
export function manejarMovimientos(
  solicitud: SolicitudMovimientos,
  conjunto: readonly Movimiento[],
  escenario: Escenario,
  fallarTransitoriamente = false,
): RespuestaSimulada {
  const deEscenario = respuestaDeEscenarioDeError(escenario);
  if (deEscenario !== null) return deEscenario;
  if (escenario === 'fallo-transitorio' && fallarTransitoriamente) {
    return error(503, 'SERVICIO_NO_DISPONIBLE');
  }

  if (solicitud.cuentaId !== CUENTA_SIMULADA) return error(403, 'SIN_PERMISO_CUENTA');

  const { desde, hasta, texto, limite: limiteTexto, cursor } = solicitud.query;
  const msDesde = parsearFecha(desde);
  const msHasta = parsearFecha(hasta);
  if (msDesde === null || msHasta === null || msDesde > msHasta) return parametroInvalido();
  if ((msHasta - msDesde) / MS_POR_DIA > MAX_DIAS_RANGO) return parametroInvalido();

  const textoEfectivo = texto === undefined || texto === '' ? null : texto;
  if (textoEfectivo !== null && textoEfectivo.length < 3) return parametroInvalido();

  let limite = LIMITE_POR_DEFECTO;
  if (limiteTexto !== undefined) {
    if (!/^\d+$/.test(limiteTexto)) return parametroInvalido();
    limite = Number(limiteTexto);
    if (limite < 1 || limite > LIMITE_MAXIMO) return parametroInvalido();
  }

  let cursorEfectivo: string | null = null;
  if (cursor !== undefined && cursor !== '') {
    const pagina = decodificarCursor(cursor);
    if (pagina === null || pagina < 2) return parametroInvalido();
    cursorEfectivo = cursor;
  }

  const cuentaId = CUENTA_SIMULADA;
  if (escenario === 'vacio') {
    return {
      estado: 200,
      cabeceras: {},
      cuerpo: {
        cuentaId,
        movimientos: [],
        siguienteCursor: null,
        totalAproximado: 0,
        consolidacionEnCurso: false,
      },
      retrasoMs: 0,
    };
  }

  const consolidacion = escenario === 'consolidacion';
  const base = consolidacion
    ? conjunto.filter((movimiento) => movimiento.fecha.slice(0, 10) !== DIA_CONSOLIDACION)
    : conjunto;
  const resultado = consultar(base, {
    desde: desde as string,
    hasta: hasta as string,
    texto: textoEfectivo,
    cursor: cursorEfectivo,
    limite,
  });

  return {
    estado: 200,
    cabeceras: {},
    cuerpo: {
      cuentaId,
      movimientos: resultado.movimientos,
      siguienteCursor: resultado.siguienteCursor,
      totalAproximado: resultado.total,
      consolidacionEnCurso: consolidacion,
    },
    retrasoMs: escenario === 'carga' ? RETRASO_CARGA_MS : 0,
  };
}
