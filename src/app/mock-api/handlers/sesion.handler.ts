import type { RenovarSesionResponseDto } from '../../api-contracts/sesion.dto';
import {
  calcularVencimientoSesion,
  CSRF_TOKEN_INICIAL_SIMULADO,
  rotarTokenCsrf,
  type EstadoSimulacion,
} from '../estado-simulacion';
import type { RespuestaSimulada } from '../respuesta-simulada';
import { aIsoBogota, obtenerCabecera } from './utilidades-handlers';

/** Alias compatible; DATO_SIMULADO inicial, no es un token bancario real. */
export const CSRF_TOKEN_SIMULADO = CSRF_TOKEN_INICIAL_SIMULADO;

export interface SolicitudSesion {
  readonly cabeceras: Readonly<Record<string, string | undefined>>;
}

/** Handler puro de POST /sesion/renovar; el enrutador comprueba primero sesión y límite. */
export function manejarRenovarSesion(
  solicitud: SolicitudSesion,
  estado: EstadoSimulacion,
  ahora: Date,
): RespuestaSimulada {
  if (obtenerCabecera(solicitud.cabeceras, 'X-CSRF-Token') !== estado.csrfToken) {
    return {
      estado: 401,
      cabeceras: {},
      cuerpo: { codigo: 'SESION_VENCIDA' },
      retrasoMs: 0,
    };
  }

  const cuerpo: RenovarSesionResponseDto = {
    venceEn: aIsoBogota(calcularVencimientoSesion(ahora)),
    csrfToken: rotarTokenCsrf(estado),
  };
  return { estado: 200, cabeceras: {}, cuerpo, retrasoMs: 0 };
}
