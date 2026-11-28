import type { Movimiento } from '../features/movimientos/domain/movimiento';
import type { Escenario } from './escenarios';
import {
  consumirFalloTransitorio,
  estaSesionVencida,
  registrarSolicitud,
  renovarSesion,
  type EstadoSimulacion,
} from './estado-simulacion';
import { manejarBeneficiarios } from './handlers/beneficiarios.handler';
import { manejarMovimientos } from './handlers/movimientos.handler';
import { manejarRenovarSesion } from './handlers/sesion.handler';
import { aIsoBogota } from './handlers/utilidades-handlers';
import type { RespuestaSimulada } from './respuesta-simulada';

export interface SolicitudSimulada {
  readonly metodo: string;
  /** Ruta sin query, p. ej. `/api/v1/cuentas/CC-0001-4471/movimientos`. */
  readonly ruta: string;
  readonly query: Readonly<Record<string, string | undefined>>;
  readonly cabeceras: Readonly<Record<string, string | undefined>>;
  readonly cuerpo?: unknown;
}

type RutaReconocida =
  | { readonly tipo: 'movimientos'; readonly cuentaId: string }
  | { readonly tipo: 'beneficiarios' }
  | { readonly tipo: 'renovar-sesion' };

const BASE_API = '/api/v1';
const RUTA_MOVIMIENTOS = /^\/cuentas\/([^/]+)\/movimientos$/;
const RETRY_AFTER_ESCENARIO_SEGUNDOS = 3;

function error(
  estado: number,
  codigo: string,
  cabeceras: Record<string, string> = {},
): RespuestaSimulada {
  return { estado, cabeceras, cuerpo: { codigo }, retrasoMs: 0 };
}

const noEncontrado = (): RespuestaSimulada => error(404, 'NO_ENCONTRADO');

function decodificar(segmento: string): string | null {
  try {
    return decodeURIComponent(segmento);
  } catch {
    return null;
  }
}

function reconocerRuta(solicitud: SolicitudSimulada): RutaReconocida | null {
  if (!solicitud.ruta.startsWith(`${BASE_API}/`)) return null;
  const ruta = solicitud.ruta.slice(BASE_API.length).replace(/(?<=.)\/$/, '');
  const metodo = solicitud.metodo.toUpperCase();

  if (metodo === 'GET') {
    const coincidencia = RUTA_MOVIMIENTOS.exec(ruta);
    if (coincidencia === null) return null;
    const cuentaId = decodificar(coincidencia[1]);
    return cuentaId === null ? null : { tipo: 'movimientos', cuentaId };
  }

  if (metodo === 'POST' && ruta === '/beneficiarios') return { tipo: 'beneficiarios' };
  if (metodo === 'POST' && ruta === '/sesion/renovar') return { tipo: 'renovar-sesion' };
  return null;
}

/** Permite al interceptor cargar los 50.000 movimientos solo cuando la ruta los necesita. */
export function requiereConjuntoMovimientos(solicitud: SolicitudSimulada): boolean {
  return reconocerRuta(solicitud)?.tipo === 'movimientos';
}

function completarRespuestaExitosa(
  respuesta: RespuestaSimulada,
  estado: EstadoSimulacion,
  ahora: Date,
): RespuestaSimulada {
  if (respuesta.estado < 200 || respuesta.estado >= 300) return respuesta;
  const vencimiento = renovarSesion(estado, ahora);
  return {
    ...respuesta,
    cabeceras: {
      ...respuesta.cabeceras,
      'X-Sesion-Vence-En': aIsoBogota(vencimiento),
    },
  };
}

/** Enrutador puro: reconoce primero la ruta y después aplica las políticas comunes. */
export function enrutar(
  solicitud: SolicitudSimulada,
  conjunto: readonly Movimiento[],
  estado: EstadoSimulacion,
  ahora: Date,
  escenario: Escenario,
): RespuestaSimulada {
  const ruta = reconocerRuta(solicitud);
  if (ruta === null) return noEncontrado();

  if (escenario === 'sesion-vencida' || estaSesionVencida(estado, ahora)) {
    return error(401, 'SESION_VENCIDA');
  }

  if (escenario === 'limite') {
    return error(429, 'LIMITE_EXCEDIDO', {
      'Retry-After': String(RETRY_AFTER_ESCENARIO_SEGUNDOS),
    });
  }

  const limite = registrarSolicitud(estado, ahora);
  if (!limite.permitida) {
    return error(429, 'LIMITE_EXCEDIDO', {
      'Retry-After': String(limite.retryAfterSegundos),
    });
  }

  let respuesta: RespuestaSimulada;
  switch (ruta.tipo) {
    case 'movimientos':
      respuesta = manejarMovimientos(
        { cuentaId: ruta.cuentaId, query: solicitud.query },
        conjunto,
        escenario,
        escenario === 'fallo-transitorio' && consumirFalloTransitorio(estado),
      );
      break;
    case 'beneficiarios':
      respuesta = manejarBeneficiarios(
        { cabeceras: solicitud.cabeceras, cuerpo: solicitud.cuerpo },
        estado,
        ahora,
      );
      break;
    case 'renovar-sesion':
      respuesta = manejarRenovarSesion({ cabeceras: solicitud.cabeceras }, estado, ahora);
      break;
  }

  return completarRespuestaExitosa(respuesta, estado, ahora);
}
