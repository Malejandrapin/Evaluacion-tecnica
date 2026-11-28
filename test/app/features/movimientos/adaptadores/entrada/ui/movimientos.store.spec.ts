import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FakeMovimientosGateway } from '@testing/fixtures/gateway-falso';
import { crearPagina } from '@testing/fixtures/movimientos.fixture';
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
