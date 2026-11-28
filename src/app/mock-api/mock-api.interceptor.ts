import {
  HttpErrorResponse,
  HttpHeaders,
  HttpResponse,
  type HttpInterceptorFn,
  type HttpRequest,
} from '@angular/common/http';
import { defer, from, of, switchMap, throwError, timer } from 'rxjs';
import type { SolicitudSimulada } from './enrutador';
import { esEscenario, type Escenario } from './escenarios';
import { crearEstadoSimulacion, type EstadoSimulacion } from './estado-simulacion';
import type { RespuestaSimulada } from './respuesta-simulada';

/** Carga diferida del enrutador y solo genera movimientos para el GET que los usa. */
async function cargarSimulacion(solicitud: SolicitudSimulada) {
  const moduloEnrutador = await import('./enrutador');
  const conjunto = moduloEnrutador.requiereConjuntoMovimientos(solicitud)
    ? await import('./movimientos-repositorio').then((modulo) => modulo.obtenerMovimientos())
    : [];
  return { enrutar: moduloEnrutador.enrutar, conjunto };
}

/** Lee `?escenario=` de la query; un valor ausente o desconocido equivale a `normal`. */
export function leerEscenario(search: string): Escenario {
  const valor = new URLSearchParams(search).get('escenario');
  return esEscenario(valor) ? valor : 'normal';
}

function aSolicitudSimulada(req: HttpRequest<unknown>): SolicitudSimulada {
  const url = new URL(req.urlWithParams, 'http://localhost');
  const query: Record<string, string | undefined> = {};
  url.searchParams.forEach((valor, clave) => {
    query[clave] = valor;
  });
  const cabeceras: Record<string, string | undefined> = {};
  for (const nombre of req.headers.keys()) {
    cabeceras[nombre] = req.headers.get(nombre) ?? undefined;
  }
  return {
    metodo: req.method,
    ruta: url.pathname,
    query,
    cabeceras,
    cuerpo: req.body,
  };
}

function aRespuestaHttp(req: HttpRequest<unknown>, respuesta: RespuestaSimulada) {
  const headers = new HttpHeaders(respuesta.cabeceras);
  if (respuesta.estado < 400) {
    return of(
      new HttpResponse({
        status: respuesta.estado,
        body: respuesta.cuerpo,
        headers,
        url: req.url,
      }),
    );
  }
  return throwError(
    () =>
      new HttpErrorResponse({
        status: respuesta.estado,
        error: respuesta.cuerpo,
        headers,
        url: req.url,
      }),
  );
}

/**
 * Crea un interceptor con estado aislado. El reloj y el estado se pueden inyectar en pruebas.
 * Cada petición captura una sola vez el instante que usa todo el enrutamiento.
 */
export function crearMockApiInterceptor(
  leerBusqueda: () => string = () => window.location.search,
  reloj: () => Date = () => new Date(),
  estado: EstadoSimulacion = crearEstadoSimulacion(reloj()),
): HttpInterceptorFn {
  return (req) =>
    defer(() => {
      const ahora = reloj();
      const solicitud = aSolicitudSimulada(req);
      const escenario = leerEscenario(leerBusqueda());
      return from(cargarSimulacion(solicitud)).pipe(
        switchMap(({ enrutar, conjunto }) => {
          const respuesta = enrutar(solicitud, conjunto, estado, ahora, escenario);
          return timer(respuesta.retrasoMs).pipe(
            switchMap(() => aRespuestaHttp(req, respuesta)),
          );
        }),
      );
    });
}

export const mockApiInterceptor: HttpInterceptorFn = crearMockApiInterceptor();
