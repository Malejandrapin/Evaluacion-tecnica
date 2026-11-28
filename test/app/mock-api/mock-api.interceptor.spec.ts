import {
  HttpClient,
  HttpErrorResponse,
  HttpHeaders,
  HttpRequest,
  provideHttpClient,
  withFetch,
  withInterceptors,
  type HttpHandlerFn,
  type HttpInterceptorFn,
  type HttpResponse,
} from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import type { InscribirBeneficiarioRequestDto } from '@app/api-contracts/beneficiarios.dto';
import {
  CLAVE_DINAMICA_SIMULADA,
  crearEstadoSimulacion,
  type EstadoSimulacion,
} from '@app/mock-api/estado-simulacion';
import { crearMockApiInterceptor, leerEscenario } from '@app/mock-api/mock-api.interceptor';

const URL_MOV =
  '/api/v1/cuentas/CC-0001-4471/movimientos?desde=2026-11-01&hasta=2026-11-20&limite=5';
const AHORA = new Date('2026-11-20T12:00:00.000Z');
const CUERPO_VALIDO: InscribirBeneficiarioRequestDto = {
  tipoDocumento: 'NIT',
  numeroDocumento: '900123456',
  nombre: 'Empresa Uno',
  codigoBanco: '0102',
  tipoCuenta: 'CORRIENTE',
  numeroCuenta: '123456789',
  correoNotificacion: 'tesoreria@empresa.co',
  claveDinamica: CLAVE_DINAMICA_SIMULADA,
};

function crearHttp(opciones: {
  readonly leerBusqueda?: () => string;
  readonly reloj?: () => Date;
  readonly estado?: EstadoSimulacion;
  readonly espiarAutorizacion?: (auth: string | null) => void;
} = {}): HttpClient {
  const reloj = opciones.reloj ?? (() => new Date());
  const interceptor = crearMockApiInterceptor(
    opciones.leerBusqueda ?? (() => ''),
    reloj,
    opciones.estado ?? crearEstadoSimulacion(reloj()),
  );
  const espia: HttpInterceptorFn = (req, next) => {
    opciones.espiarAutorizacion?.(req.headers.get('Authorization'));
    return next(req);
  };
  TestBed.configureTestingModule({
    providers: [provideHttpClient(withFetch(), withInterceptors([espia, interceptor]))],
  });
  return TestBed.inject(HttpClient);
}

const get = (http: HttpClient, url = URL_MOV) =>
  firstValueFrom(http.get(url, { observe: 'response' }));

const capturarError = async (promesa: Promise<unknown>): Promise<HttpErrorResponse> => {
  const resultado = await promesa.catch((error: unknown) => error);
  expect(resultado).toBeInstanceOf(HttpErrorResponse);
  return resultado as HttpErrorResponse;
};

describe('mockApiInterceptor', () => {
  it('convierte un 200 y expone X-Sesion-Vence-En', async () => {
    const respuesta = (await get(
      crearHttp({ reloj: () => AHORA }),
    )) as HttpResponse<{ readonly movimientos: readonly unknown[] }>;
    expect(respuesta.status).toBe(200);
    expect(respuesta.headers.get('X-Sesion-Vence-En')).toBe(
      '2026-11-20T07:05:00.000-05:00',
    );
    expect(respuesta.body?.movimientos).toHaveLength(5);
  });

  it('convierte 429 y conserva Retry-After en HttpErrorResponse', async () => {
    const http = crearHttp({ leerBusqueda: () => '?escenario=limite', reloj: () => AHORA });
    const error = await capturarError(get(http));
    expect(error.status).toBe(429);
    expect(error.error).toEqual({ codigo: 'LIMITE_EXCEDIDO' });
    expect(error.headers.get('Retry-After')).toBe('3');
  });

  it('un escenario desconocido equivale a normal', async () => {
    expect(leerEscenario('?escenario=inexistente')).toBe('normal');
    expect(leerEscenario('')).toBe('normal');
    expect((await get(crearHttp({ leerBusqueda: () => '?escenario=inexistente' }))).status).toBe(
      200,
    );
  });

  it('fallo-transitorio falla la primera solicitud de ese escenario, no una solicitud normal anterior', async () => {
    let search = '';
    const http = crearHttp({ leerBusqueda: () => search, reloj: () => AHORA });
    expect((await get(http)).status).toBe(200);
    search = '?escenario=fallo-transitorio';
    expect((await capturarError(get(http))).status).toBe(503);
    expect((await get(http)).status).toBe(200);
  });

  it('captura el reloj una sola vez por petición cuando el estado es inyectado', async () => {
    const estado = crearEstadoSimulacion(AHORA);
    const reloj = vi.fn(() => AHORA);
    const http = crearHttp({ reloj, estado });
    await capturarError(
      firstValueFrom(
        http.post('/api/v1/sesion/renovar', null, {
          headers: { 'X-CSRF-Token': 'incorrecto' },
          observe: 'response',
        }),
      ),
    );
    expect(reloj).toHaveBeenCalledTimes(1);
  });

  it('POST beneficiarios conserva cuerpo, estado 201 y cabecera común', async () => {
    const estado = crearEstadoSimulacion(AHORA);
    const http = crearHttp({ reloj: () => AHORA, estado });
    const respuesta = await firstValueFrom(
      http.post<{ readonly beneficiarioId: string }>('/api/v1/beneficiarios', CUERPO_VALIDO, {
        headers: {
          'X-CSRF-Token': estado.csrfToken,
          'Idempotency-Key': '00000000-0000-4000-8000-000000000001',
        },
        observe: 'response',
      }),
    );
    expect(respuesta.status).toBe(201);
    expect(respuesta.body?.beneficiarioId).toBe('BEN-77120');
    expect(respuesta.headers.get('X-Sesion-Vence-En')).toBe(
      '2026-11-20T07:05:00.000-05:00',
    );
  });

  it('las instancias mantienen aislados sus contadores de rate limit', async () => {
    const estadoUno = crearEstadoSimulacion(AHORA);
    const estadoDos = crearEstadoSimulacion(AHORA);
    const primero = crearMockApiInterceptor(() => '', () => AHORA, estadoUno);
    const segundo = crearMockApiInterceptor(() => '', () => AHORA, estadoDos);
    const peticion = new HttpRequest('POST', '/api/v1/sesion/renovar', null, {
      headers: new HttpHeaders({ 'X-CSRF-Token': 'incorrecto' }),
    });
    const siguiente: HttpHandlerFn = () =>
      throwError(() => new Error('El mock no debe delegar rutas bajo prueba.'));
    const ejecutar = (interceptor: HttpInterceptorFn) =>
      firstValueFrom(interceptor(peticion, siguiente)).catch((error: unknown) => error);

    for (let indice = 0; indice < 10; indice += 1) {
      expect((await ejecutar(primero) as HttpErrorResponse).status).toBe(401);
    }
    expect((await ejecutar(primero) as HttpErrorResponse).status).toBe(429);
    expect((await ejecutar(segundo) as HttpErrorResponse).status).toBe(401);
    expect(estadoUno.solicitudesRecientesMs).toHaveLength(10);
    expect(estadoDos.solicitudesRecientesMs).toHaveLength(1);
  });

  it('las rutas desconocidas siguen convirtiéndose en 404', async () => {
    const error = await capturarError(get(crearHttp(), '/api/v1/desconocida'));
    expect(error.status).toBe(404);
    expect(error.error).toEqual({ codigo: 'NO_ENCONTRADO' });
  });

  it('ninguna petición lleva Authorization', async () => {
    const vistas: (string | null)[] = [];
    await get(crearHttp({ espiarAutorizacion: (valor) => vistas.push(valor) }));
    expect(vistas).toEqual([null]);
  });
});
