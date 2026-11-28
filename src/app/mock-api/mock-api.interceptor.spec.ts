import { HttpClient, HttpErrorResponse, provideHttpClient, withFetch, withInterceptors, type HttpResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { crearMockApiInterceptor, leerEscenario } from './mock-api.interceptor';

const URL_MOV = '/api/v1/cuentas/CC-0001-4471/movimientos?desde=2026-11-01&hasta=2026-11-20&limite=5';

function crearHttp(search: string, espiar?: (auth: string | null) => void): HttpClient {
  const interceptor = crearMockApiInterceptor(() => search);
  const espia: import('@angular/common/http').HttpInterceptorFn = (req, next) => {
    espiar?.(req.headers.get('Authorization'));
    return next(req);
  };
  TestBed.configureTestingModule({
    providers: [provideHttpClient(withFetch(), withInterceptors([espia, interceptor]))],
  });
  return TestBed.inject(HttpClient);
}

const get = (http: HttpClient, url = URL_MOV) => firstValueFrom(http.get(url, { observe: 'response' }));

describe('mockApiInterceptor', () => {
  it('200 expone X-Sesion-Vence-En', async () => {
    const r = (await get(crearHttp('?escenario=normal'))) as HttpResponse<{ movimientos: unknown[] }>;
    expect(r.status).toBe(200);
    expect(r.headers.get('X-Sesion-Vence-En')).toBeTruthy();
    expect(r.body?.movimientos.length).toBe(5);
  });

  it('429 expone Retry-After en el HttpErrorResponse', async () => {
    const http = crearHttp('?escenario=limite');
    const err = await get(http).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(HttpErrorResponse);
    expect((err as HttpErrorResponse).status).toBe(429);
    expect((err as HttpErrorResponse).headers.get('Retry-After')).toBe('3');
  });

  it('un escenario desconocido equivale a normal', async () => {
    expect(leerEscenario('?escenario=inexistente')).toBe('normal');
    expect(leerEscenario('')).toBe('normal');
    const r = await get(crearHttp('?escenario=inexistente'));
    expect(r.status).toBe(200);
  });

  it('fallo-transitorio falla la primera vez y luego responde', async () => {
    const http = crearHttp('?escenario=fallo-transitorio');
    const err = await get(http).catch((e: unknown) => e);
    expect((err as HttpErrorResponse).status).toBe(503);
    expect((await get(http)).status).toBe(200);
  });

  it('ninguna petición lleva Authorization', async () => {
    const vistos: (string | null)[] = [];
    await get(crearHttp('', (a) => vistos.push(a)));
    expect(vistos).toEqual([null]);
  });
});
