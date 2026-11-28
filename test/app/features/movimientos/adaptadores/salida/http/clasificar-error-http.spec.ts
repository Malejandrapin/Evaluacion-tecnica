import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { clasificarErrorHttp } from '@app/features/movimientos/adaptadores/salida/http/clasificar-error-http';

function resp(status: number, error: unknown = null, retryAfter?: string): HttpErrorResponse {
  const headers = new HttpHeaders(retryAfter === undefined ? {} : { 'Retry-After': retryAfter });
  return new HttpErrorResponse({ status, error, headers, url: 'http://x/secreto' });
}

describe('clasificarErrorHttp', () => {
  it.each([
    [400, 'PARAMETRO_INVALIDO'],
    [401, 'SESION_VENCIDA'],
    [403, 'SIN_PERMISO_CUENTA'],
    [503, 'SERVICIO_NO_DISPONIBLE'],
    [500, 'DESCONOCIDO'],
  ])('estado %i → %s', (status, tipo) => {
    expect(clasificarErrorHttp(resp(status)).detalle.tipo).toBe(tipo);
  });

  it('429 con Retry-After: 2 → 2', () => {
    expect(clasificarErrorHttp(resp(429, null, '2')).detalle).toEqual({
      tipo: 'LIMITE_EXCEDIDO',
      retryAfterSegundos: 2,
    });
  });

  it.each([[undefined], ['abc'], ['0']])('429 con Retry-After %s → null', (h) => {
    expect(clasificarErrorHttp(resp(429, null, h)).detalle).toEqual({
      tipo: 'LIMITE_EXCEDIDO',
      retryAfterSegundos: null,
    });
  });

  it('estado 0 → RED', () => {
    expect(clasificarErrorHttp(resp(0)).detalle.tipo).toBe('RED');
  });

  it('502 con código en el cuerpo → SERVICIO_NO_DISPONIBLE', () => {
    const e = clasificarErrorHttp(resp(502, { codigo: 'SERVICIO_NO_DISPONIBLE' }));
    expect(e.detalle.tipo).toBe('SERVICIO_NO_DISPONIBLE');
  });

  it('el message es solo el código', () => {
    const e = clasificarErrorHttp(resp(500, { detalle: 'datos sensibles' }));
    expect(e.message).toBe('DESCONOCIDO');
  });
});
