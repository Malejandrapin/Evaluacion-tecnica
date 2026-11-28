import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FakeMovimientosGateway } from '@testing/fixtures/gateway-falso';
import { crearMovimientos, crearPagina } from '@testing/fixtures/movimientos.fixture';
import { CUENTA_ACTIVA_ID } from '@app/core/config/cuenta-activa';
import { MovimientosGateway } from '@app/features/movimientos/application/puertos/salida/movimientos.gateway';
import { ErrorConsultaMovimientos } from '@app/features/movimientos/domain/errores-consulta';
import { MovimientosStore } from '@app/features/movimientos/adaptadores/entrada/ui/movimientos.store';

describe('MovimientosStore', () => {
  let gateway: FakeMovimientosGateway;
  let store: MovimientosStore;

  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({
      providers: [
        MovimientosStore,
        { provide: MovimientosGateway, useClass: FakeMovimientosGateway },
      ],
    });
    gateway = TestBed.inject(MovimientosGateway) as FakeMovimientosGateway;
    store = TestBed.inject(MovimientosStore);
  });

  afterEach(() => {
    TestBed.resetTestingModule();
    vi.useRealTimers();
  });

  const limite = (retryAfterSegundos: number | null) =>
    new ErrorConsultaMovimientos({ tipo: 'LIMITE_EXCEDIDO', retryAfterSegundos });

  it('inicia inactivo, pasa por cargando y llega a exitoso', () => {
    expect(store.estado().tipo).toBe('inactivo');
    store.iniciar();
    expect(store.estado()).toEqual({ tipo: 'cargando' });
    expect(gateway.consultas[0].cuentaId).toBe(CUENTA_ACTIVA_ID);
    const pagina = crearPagina();
    gateway.responder(pagina);
    expect(store.estado()).toEqual({ tipo: 'exitoso', pagina });
  });

  it('página sin filas y sin consolidación pasa a vacio', () => {
    store.iniciar();
    const pagina = crearPagina({ movimientos: [], consolidacionEnCurso: false });
    gateway.responder(pagina);
    expect(store.estado()).toEqual({ tipo: 'vacio', pagina });
  });

  it('un error del gateway pasa a error con su detalle', () => {
    store.iniciar();
    gateway.fallar(new ErrorConsultaMovimientos({ tipo: 'RED' }));
    expect(store.estado()).toEqual({ tipo: 'error', detalle: { tipo: 'RED' } });
  });

  it('un error desconocido se clasifica como DESCONOCIDO', () => {
    store.iniciar();
    gateway.fallar(new Error('x'));
    expect(store.estado()).toEqual({ tipo: 'error', detalle: { tipo: 'DESCONOCIDO' } });
  });

  it('reintentar pasa por cargando sin conservar datos', () => {
    store.iniciar();
    gateway.responder(crearPagina());
    store.reintentar();
    expect(store.estado()).toEqual({ tipo: 'cargando' });
    expect(gateway.llamadas).toHaveLength(2);
  });

  it('una respuesta vieja no sustituye a la nueva', () => {
    store.iniciar();
    store.reintentar();
    const nueva = crearPagina({ totalAproximado: 7 });
    gateway.responder(nueva, 1);
    gateway.responder(crearPagina({ totalAproximado: 1 }), 0);
    expect(store.estado()).toEqual({ tipo: 'exitoso', pagina: nueva });
  });

  it('debouncea la búsqueda y cancela la consulta anterior al cambiar el texto', () => {
    store.iniciar();
    expect(gateway.consultas[0].limite).toBe(500);

    store.buscar('RC-448');
    store.buscar('RC-448120');
    vi.advanceTimersByTime(349);
    expect(gateway.llamadas).toHaveLength(1);

    vi.advanceTimersByTime(1);
    expect(gateway.consultas).toHaveLength(2);
    expect(gateway.consultas[1].texto).toBe('RC-448120');
    gateway.responder(crearPagina({ totalAproximado: 1 }), 1);
    gateway.responder(crearPagina({ totalAproximado: 4870 }), 0);
    expect(store.estado()).toEqual({
      tipo: 'exitoso',
      pagina: crearPagina({ totalAproximado: 1 }),
    });
  });

  it('carga un solo lote en vuelo y anexa páginas al resultado actual', () => {
    store.iniciar();
    const primera = crearMovimientos(500);
    gateway.responder(
      crearPagina({
        movimientos: primera,
        siguienteCursor: 'cursor-2',
        totalAproximado: 501,
      }),
    );

    store.cargarMas();
    store.cargarMas();
    vi.advanceTimersByTime(125);
    expect(gateway.consultas).toHaveLength(2);
    expect(gateway.consultas[1].cursor).toBe('cursor-2');
    expect(gateway.consultas[1].limite).toBe(500);

    gateway.responder(
      crearPagina({ movimientos: crearMovimientos(501).slice(500), totalAproximado: 501 }),
    );
    const estado = store.estado();
    expect(estado.tipo).toBe('exitoso');
    if (estado.tipo === 'exitoso') {
      expect(estado.pagina.movimientos).toHaveLength(501);
      expect(estado.pagina.siguienteCursor).toBeNull();
    }
  });

  it('detiene las peticiones tras 429 y permite reintentar después de Retry-After', () => {
    store.iniciar();
    gateway.responder(crearPagina({ siguienteCursor: 'cursor-2' }));
    store.cargarMas();
    vi.advanceTimersByTime(125);
    gateway.fallar(limite(2));

    expect(store.errorCargaMas()).toEqual({
      tipo: 'LIMITE_EXCEDIDO',
      retryAfterSegundos: 2,
    });
    store.cargarMas();
    store.reintentarCargaMas();
    expect(gateway.consultas).toHaveLength(2);

    vi.advanceTimersByTime(2000);
    store.reintentarCargaMas();
    vi.advanceTimersByTime(125);
    expect(gateway.consultas).toHaveLength(3);
    expect(gateway.consultas[2].cursor).toBe('cursor-2');
  });

  it('429 con retryAfter=2 cuenta 2→0 en 2 s y limpia el temporizador', () => {
    store.iniciar();
    gateway.fallar(limite(2));
    expect(store.segundosRestantes()).toBe(2);
    expect(vi.getTimerCount()).toBe(1);
    vi.advanceTimersByTime(1000);
    expect(store.segundosRestantes()).toBe(1);
    vi.advanceTimersByTime(1000);
    expect(store.segundosRestantes()).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('429 sin retryAfter usa 5 segundos', () => {
    store.iniciar();
    gateway.fallar(limite(null));
    expect(store.segundosRestantes()).toBe(5);
  });

  it('reintentar durante la cuenta regresiva limpia el temporizador', () => {
    store.iniciar();
    gateway.fallar(limite(3));
    store.reintentar();
    expect(store.segundosRestantes()).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('destruir limpia el temporizador y las suscripciones', () => {
    store.iniciar();
    gateway.fallar(limite(3));
    expect(vi.getTimerCount()).toBe(1);
    TestBed.resetTestingModule();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('tras un 429 hay una sola llamada al gateway (sin reintentos automáticos)', () => {
    store.iniciar();
    gateway.fallar(limite(2));
    vi.advanceTimersByTime(10_000);
    expect(gateway.llamadas).toHaveLength(1);
  });
});
