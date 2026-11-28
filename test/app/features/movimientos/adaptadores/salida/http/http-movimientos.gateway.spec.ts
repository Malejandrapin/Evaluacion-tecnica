import { provideHttpClient, withFetch } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { ConsultaMovimientos } from '@app/features/movimientos/application/consulta';
import { MovimientosGateway } from '@app/features/movimientos/application/puertos/salida/movimientos.gateway';
import { ErrorConsultaMovimientos } from '@app/features/movimientos/domain/errores-consulta';
import { HttpMovimientosGateway } from '@app/features/movimientos/adaptadores/salida/http/http-movimientos.gateway';

const URL_BASE = '/api/v1/cuentas/CC-0001-4471/movimientos';
const consulta: ConsultaMovimientos = {
  cuentaId: 'CC-0001-4471',
  desde: '2026-11-01',
  hasta: '2026-11-20',
  texto: null,
  cursor: null,
  limite: 100,
};
const cuerpo = (over: Record<string, unknown> = {}) => ({
  cuentaId: 'CC-0001-4471',
  movimientos: [
    {
      id: 'M1',
      fecha: '2026-11-15T10:00:00-05:00',
      descripcion: 'Pago',
      referencia: 'R1',
      naturaleza: 'CREDITO',
      valor: '350000.50',
      moneda: 'COP',
      estado: 'APLICADO',
      saldoPosterior: '10.00',
    },
  ],
  siguienteCursor: 'c2',
  totalAproximado: 1,
  consolidacionEnCurso: false,
  ...over,
});

describe('HttpMovimientosGateway', () => {
  let gateway: MovimientosGateway;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withFetch()),
        provideHttpClientTesting(),
        { provide: MovimientosGateway, useClass: HttpMovimientosGateway },
      ],
    });
    gateway = TestBed.inject(MovimientosGateway);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  function error(fn: (r: HttpTestingController) => void): ErrorConsultaMovimientos {
    let err: unknown;
    gateway.listar(consulta).subscribe({ error: (e) => (err = e) });
    fn(http);
    expect(err).toBeInstanceOf(ErrorConsultaMovimientos);
    return err as ErrorConsultaMovimientos;
  }

  it('envía desde, hasta y limite; omite texto y cursor nulos; sin Authorization', () => {
    gateway.listar(consulta).subscribe();
    const req = http.expectOne((r) => r.url === URL_BASE);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('desde')).toBe('2026-11-01');
    expect(req.request.params.get('hasta')).toBe('2026-11-20');
    expect(req.request.params.get('limite')).toBe('100');
    expect(req.request.params.has('texto')).toBe(false);
    expect(req.request.params.has('cursor')).toBe(false);
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush(cuerpo());
  });

  it('incluye texto y cursor cuando no son null', () => {
    gateway.listar({ ...consulta, texto: 'pago', cursor: 'abc' }).subscribe();
    const req = http.expectOne((r) => r.url === URL_BASE);
    expect(req.request.params.get('texto')).toBe('pago');
    expect(req.request.params.get('cursor')).toBe('abc');
    req.flush(cuerpo());
  });

  it('transforma la respuesta conservando los montos como string', () => {
    let valor = '';
    let cursor: string | null | undefined;
    let completo = false;
    gateway.listar(consulta).subscribe({
      next: (p) => {
        valor = p.movimientos[0].valor;
        cursor = p.siguienteCursor;
      },
      complete: () => (completo = true),
    });
    http.expectOne((r) => r.url === URL_BASE).flush(cuerpo());
    expect(valor).toBe('350000.50');
    expect(cursor).toBe('c2');
    expect(completo).toBe(true);
  });

  it('siguienteCursor null se conserva como null', () => {
    let cursor: string | null | undefined;
    gateway.listar(consulta).subscribe((p) => (cursor = p.siguienteCursor));
    http.expectOne((r) => r.url === URL_BASE).flush(cuerpo({ siguienteCursor: null }));
    expect(cursor).toBeNull();
  });

  it('respuesta con naturaleza OTRA emite RESPUESTA_INVALIDA', () => {
    const e = error((h) => {
      const b = cuerpo();
      b.movimientos[0].naturaleza = 'OTRA';
      h.expectOne((r) => r.url === URL_BASE).flush(b);
    });
    expect(e.detalle.tipo).toBe('RESPUESTA_INVALIDA');
  });

  it('respuesta con valor "12.5" emite RESPUESTA_INVALIDA', () => {
    const e = error((h) => {
      const b = cuerpo();
      b.movimientos[0].valor = '12.5';
      h.expectOne((r) => r.url === URL_BASE).flush(b);
    });
    expect(e.detalle.tipo).toBe('RESPUESTA_INVALIDA');
  });

  it('clasifica errores HTTP básicos', () => {
    const casos: [number, string][] = [
      [400, 'PARAMETRO_INVALIDO'],
      [401, 'SESION_VENCIDA'],
      [403, 'SIN_PERMISO_CUENTA'],
      [503, 'SERVICIO_NO_DISPONIBLE'],
    ];
    for (const [status, tipo] of casos) {
      const e = error((h) =>
        h.expectOne((r) => r.url === URL_BASE).flush({}, { status, statusText: 'x' }),
      );
      expect(e.detalle.tipo).toBe(tipo);
    }
  });

  it('error de red (estado 0) se clasifica como RED', () => {
    const e = error((h) =>
      h.expectOne((r) => r.url === URL_BASE).error(new ProgressEvent('error')),
    );
    expect(e.detalle.tipo).toBe('RED');
  });

  it('cancelar la suscripción cancela la petición', () => {
    const sub = gateway.listar(consulta).subscribe();
    const req = http.expectOne((r) => r.url === URL_BASE);
    sub.unsubscribe();
    expect(req.cancelled).toBe(true);
  });
});
