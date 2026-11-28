import { HttpErrorResponse } from '@angular/common/http';
import { ErrorConsultaMovimientos, type DetalleError } from '../../../domain/errores-consulta';

const CODIGOS = [
  'PARAMETRO_INVALIDO',
  'SESION_VENCIDA',
  'SIN_PERMISO_CUENTA',
  'SERVICIO_NO_DISPONIBLE',
] as const;

function porEstado(estado: number): (typeof CODIGOS)[number] | 'LIMITE_EXCEDIDO' | 'DESCONOCIDO' {
  switch (estado) {
    case 400:
      return 'PARAMETRO_INVALIDO';
    case 401:
      return 'SESION_VENCIDA';
    case 403:
      return 'SIN_PERMISO_CUENTA';
    case 429:
      return 'LIMITE_EXCEDIDO';
    case 503:
      return 'SERVICIO_NO_DISPONIBLE';
    default:
      return 'DESCONOCIDO';
  }
}

/** Retry-After en segundos enteros positivos; cualquier otro valor da null. */
function leerRetryAfter(e: HttpErrorResponse): number | null {
  const bruto = e.headers?.get('Retry-After') ?? null;
  if (bruto === null || !/^\d+$/.test(bruto)) return null;
  const n = Number(bruto);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

/** Traduce un error HTTP a ErrorConsultaMovimientos. El código del cuerpo prevalece sobre el estado. */
export function clasificarErrorHttp(e: HttpErrorResponse): ErrorConsultaMovimientos {
  if (e.status === 0) return new ErrorConsultaMovimientos({ tipo: 'RED' });
  const codigo = (e.error as { codigo?: unknown } | null)?.codigo;
  const tipo =
    codigo === 'LIMITE_EXCEDIDO'
      ? 'LIMITE_EXCEDIDO'
      : (CODIGOS.find((c) => c === codigo) ?? porEstado(e.status));
  const detalle: DetalleError =
    tipo === 'LIMITE_EXCEDIDO'
      ? { tipo, retryAfterSegundos: leerRetryAfter(e) }
      : ({ tipo } as DetalleError);
  return new ErrorConsultaMovimientos(detalle);
}
