import { ErrorConsultaMovimientos } from '../../../domain/errores-consulta';
import { parseMontoDecimal } from '../../../domain/monto-decimal';
import type { Movimiento } from '../../../domain/movimiento';
import type { PaginaMovimientos } from '../../../domain/pagina-movimientos';

function invalida(): never {
  throw new ErrorConsultaMovimientos({ tipo: 'RESPUESTA_INVALIDA' });
}

function esObjeto(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function texto(v: unknown): string {
  return typeof v === 'string' ? v : invalida();
}

function mapearMovimiento(v: unknown): Movimiento {
  if (!esObjeto(v)) return invalida();
  const naturaleza = v['naturaleza'];
  const estado = v['estado'];
  if (naturaleza !== 'CREDITO' && naturaleza !== 'DEBITO') return invalida();
  if (estado !== 'APLICADO' && estado !== 'REVERSADO') return invalida();
  if (v['moneda'] !== 'COP') return invalida();
  const valor = parseMontoDecimal(texto(v['valor']));
  const saldoPosterior = parseMontoDecimal(texto(v['saldoPosterior']));
  if (valor === null || saldoPosterior === null) return invalida();
  return {
    id: texto(v['id']),
    fecha: texto(v['fecha']),
    descripcion: texto(v['descripcion']),
    referencia: texto(v['referencia']),
    naturaleza,
    valor,
    moneda: 'COP',
    estado,
    saldoPosterior,
  };
}

/**
 * Valida el cuerpo 200 y lo transforma una sola vez en el modelo de dominio.
 * Lanza `ErrorConsultaMovimientos` `RESPUESTA_INVALIDA` si no cumple el contrato.
 */
export function mapearPagina(cuerpo: unknown): PaginaMovimientos {
  if (!esObjeto(cuerpo)) return invalida();
  const lista = cuerpo['movimientos'];
  if (!Array.isArray(lista)) return invalida();
  const cursor = cuerpo['siguienteCursor'];
  if (cursor !== null && typeof cursor !== 'string') return invalida();
  const total = cuerpo['totalAproximado'];
  if (typeof total !== 'number' || !Number.isFinite(total)) return invalida();
  const consolidacion = cuerpo['consolidacionEnCurso'];
  if (typeof consolidacion !== 'boolean') return invalida();

  const movimientos: Movimiento[] = new Array(lista.length);
  for (let i = 0; i < lista.length; i++) movimientos[i] = mapearMovimiento(lista[i]);

  return {
    cuentaId: texto(cuerpo['cuentaId']),
    movimientos,
    siguienteCursor: cursor,
    totalAproximado: total,
    consolidacionEnCurso: consolidacion,
  };
}
