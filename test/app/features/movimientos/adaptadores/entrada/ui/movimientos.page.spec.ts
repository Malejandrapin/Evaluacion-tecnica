import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FakeMovimientosGateway } from '@testing/fixtures/gateway-falso';
import {
  MOVIMIENTOS_EJEMPLO,
  crearMovimientos,
  crearPagina,
} from '@testing/fixtures/movimientos.fixture';
import { CUENTA_ACTIVA_ID } from '@app/core/config/cuenta-activa';
import { MovimientosGateway } from '@app/features/movimientos/application/puertos/salida/movimientos.gateway';
import {
  DetalleError,
  ErrorConsultaMovimientos,
} from '@app/features/movimientos/domain/errores-consulta';
import { MovimientosPage } from '@app/features/movimientos/adaptadores/entrada/ui/movimientos.page';

const VACIO = 'No se encontraron movimientos para el rango consultado';

describe('MovimientosPage', () => {
  let gateway: FakeMovimientosGateway;
  let fixture: ComponentFixture<MovimientosPage>;
  let el: HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [MovimientosPage],
      providers: [{ provide: MovimientosGateway, useClass: FakeMovimientosGateway }],
    });
    gateway = TestBed.inject(MovimientosGateway) as FakeMovimientosGateway;
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function crear(cuentaId?: string): void {
    fixture = TestBed.createComponent(MovimientosPage);
    if (cuentaId !== undefined) fixture.componentRef.setInput('cuentaId', cuentaId);
    el = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
  }

  const render = () => fixture.detectChanges();
  const texto = () => el.textContent!.replace(/\s+/g, ' ');
  const tabla = () => el.querySelector('table');
  const filas = () => el.querySelectorAll('tbody tr');
  const alerta = () => el.querySelector('[role="alert"]');
  const boton = () => el.querySelector('button') as HTMLButtonElement | null;
  const fallar = (detalle: DetalleError) => {
    gateway.fallar(new ErrorConsultaMovimientos(detalle));
    render();
  };

  it('usa la cuenta de la ruta y, si no llega, la cuenta activa', () => {
    crear('CC-9999-0001');
    expect(gateway.consultas[0].cuentaId).toBe('CC-9999-0001');
    fixture.destroy();
    crear();
    expect(gateway.consultas[1].cuentaId).toBe(CUENTA_ACTIVA_ID);
  });

  it('(a) en carga pide esperar, aclara que aún no está completa y no hay datos', () => {
    crear();
    expect(texto()).toContain('Consultando movimientos…');
    expect(texto()).toContain('Espere mientras termina la consulta');
    expect(texto()).toContain('aún no está completa');
    expect(texto()).toContain('no hay datos disponibles');
    expect(tabla()).toBeNull();
    expect(boton()).toBeNull();
  });

  it('(b) en éxito muestra la tabla con filas y el texto de completitud', () => {
    crear();
    gateway.responder(crearPagina());
    render();
    expect(tabla()).not.toBeNull();
    expect(filas()).toHaveLength(MOVIMIENTOS_EJEMPLO.length);
    expect(texto()).toContain('La lista está completa');
    expect(texto()).toContain('Puede volver a consultar para actualizar los resultados');
    expect(boton()!.textContent).toContain('Volver a consultar');
    expect(texto()).not.toContain('Consultando movimientos');
  });

  it('busca por texto tras el debounce y presenta el total de coincidencias', () => {
    vi.useFakeTimers();
    crear();
    const campo = el.querySelector('#buscar-movimientos') as HTMLInputElement;

    campo.value = 'RC';
    campo.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
    expect(gateway.consultas).toHaveLength(1);

    campo.value = 'RC-448120';
    campo.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
    vi.advanceTimersByTime(349);
    expect(gateway.consultas).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(gateway.consultas[1].texto).toBe('RC-448120');

    gateway.responder(crearPagina({ movimientos: [MOVIMIENTOS_EJEMPLO[0]], totalAproximado: 1 }));
    render();
    expect(texto()).toContain('Coincidencias aproximadas para «RC-448120»: 1');
    expect(filas()).toHaveLength(1);
  });

  it('(b) con más páginas indica que la lista está incompleta', () => {
    crear();
    gateway.responder(
      crearPagina({
        movimientos: crearMovimientos(100),
        siguienteCursor: 'eyJwIjoxfQ',
        totalAproximado: 50000,
      }),
    );
    render();
    expect(filas()).toHaveLength(25);
    expect(texto()).toContain('Se cargaron 100 de aproximadamente 50000');
    expect(texto()).toContain('Desplácese por la lista para cargar el resto');
    expect(texto()).toContain('Desplácese por la lista para cargar el resto');
    expect(boton()!.textContent).toContain('Volver a consultar');
    expect(texto()).not.toContain('La lista está completa');
  });

  it('(c) vacío explica completitud y permite volver a consultar', () => {
    crear();
    gateway.responder(crearPagina({ movimientos: [], totalAproximado: 0 }));
    render();
    expect(texto()).toContain(VACIO);
    expect(texto()).toContain('La consulta terminó y la lista está completa para estos criterios');
    expect(tabla()).toBeNull();
    expect(alerta()).toBeNull();
    expect(boton()!.textContent).toContain('Volver a consultar');

    boton()!.click();
    render();
    expect(gateway.llamadas).toHaveLength(2);
    expect(texto()).toContain('Consultando movimientos…');
    expect(texto()).toContain('no hay datos disponibles');
  });

  it('(d) 503 muestra alerta y "Reintentar"; al reintentar no hay filas ni alerta y luego aparecen', () => {
    crear();
    fallar({ tipo: 'SERVICIO_NO_DISPONIBLE' });
    expect(alerta()).not.toBeNull();
    expect(boton()!.textContent).toContain('Reintentar');

    boton()!.click();
    render();
    expect(gateway.llamadas).toHaveLength(2);
    expect(texto()).toContain('Consultando movimientos…');
    expect(filas()).toHaveLength(0);
    expect(alerta()).toBeNull();

    gateway.responder(crearPagina());
    render();
    expect(filas()).toHaveLength(MOVIMIENTOS_EJEMPLO.length);
  });

  it('(e) sesión vencida muestra el mensaje y el enlace, sin botón', () => {
    crear();
    fallar({ tipo: 'SESION_VENCIDA' });
    expect(texto()).toContain('Vuelva al portal del banco para autenticarse de nuevo');
    expect(el.querySelector('a')!.textContent).toContain('Volver al portal');
    expect(boton()).toBeNull();
  });

  it('(f) sin permiso no ofrece botón', () => {
    crear();
    fallar({ tipo: 'SIN_PERMISO_CUENTA' });
    expect(alerta()).not.toBeNull();
    expect(boton()).toBeNull();
  });

  it('(g) 429 con retryAfter=2 deshabilita el botón y lo habilita tras 2 s', () => {
    vi.useFakeTimers();
    crear();
    fallar({ tipo: 'LIMITE_EXCEDIDO', retryAfterSegundos: 2 });
    expect(boton()!.disabled).toBe(true);
    vi.advanceTimersByTime(1000);
    render();
    expect(boton()!.disabled).toBe(true);
    vi.advanceTimersByTime(1000);
    render();
    expect(boton()!.disabled).toBe(false);
    expect(gateway.llamadas).toHaveLength(1);
  });

  it('(h) consolidación con 0 filas muestra el aviso y no el mensaje vacío', () => {
    crear();
    gateway.responder(
      crearPagina({ movimientos: [], totalAproximado: 0, consolidacionEnCurso: true }),
    );
    render();
    expect(texto()).toContain('cierre contable está en curso');
    expect(texto()).toContain('La lista puede estar incompleta');
    expect(texto()).toContain('Vuelva a consultar después de las 00:30');
    expect(boton()!.textContent).toContain('Volver a consultar');
    expect(texto()).not.toContain(VACIO);
    expect(tabla()).toBeNull();
  });

  it('(h) consolidación con filas muestra el aviso y la tabla', () => {
    crear();
    gateway.responder(crearPagina({ consolidacionEnCurso: true }));
    render();
    expect(texto()).toContain('cierre contable está en curso');
    expect(texto()).toContain('La lista puede estar incompleta');
    expect(filas()).toHaveLength(MOVIMIENTOS_EJEMPLO.length);
    expect(boton()!.textContent).toContain('Volver a consultar');
    expect(texto()).not.toContain('La lista está completa');
  });

  it('(i) tras un éxito, un reintento fallido no deja la tabla anterior', () => {
    crear();
    gateway.responder(crearPagina());
    render();
    expect(tabla()).not.toBeNull();
    boton()!.click();
    render();
    fallar({ tipo: 'RED' });
    expect(tabla()).toBeNull();
    expect(alerta()).not.toBeNull();
  });

  it('(j) la descripción con HTML se muestra como texto', () => {
    crear();
    gateway.responder(crearPagina());
    render();
    expect(texto()).toContain('RECAUDO OFICINA FACT 8812 <ORION & CIA>');
    expect(el.querySelector('orion')).toBeNull();
  });

  it('(k) la región role="status" existe desde el primer render', () => {
    fixture = TestBed.createComponent(MovimientosPage);
    el = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
    expect(el.querySelector('.pagina-movimientos__anuncios[role="status"]')).not.toBeNull();
  });

  it('orden del DOM: cabecera → estado → tabla', () => {
    crear();
    gateway.responder(crearPagina());
    render();
    const h1 = el.querySelector('h1')!;
    const estado = el.querySelector('[role="status"]')!;
    const t = tabla()!;
    expect(h1.compareDocumentPosition(estado) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(estado.compareDocumentPosition(t) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('estructura accesible: un único h1, caption y th[scope=col]', () => {
    crear();
    gateway.responder(crearPagina());
    render();
    expect(el.querySelectorAll('h1')).toHaveLength(1);
    expect(tabla()!.querySelector('caption')!.textContent!.trim()).not.toBe('');
    const ths = el.querySelectorAll('thead th');
    expect(ths.length).toBeGreaterThan(0);
    ths.forEach((th) => expect(th.getAttribute('scope')).toBe('col'));
  });

  it('orden del DOM en error: cabecera → estado → acción de reintento', () => {
    crear();
    fallar({ tipo: 'SERVICIO_NO_DISPONIBLE' });
    const h1 = el.querySelector('h1')!;
    const estado = el.querySelector('[role="status"]')!;
    expect(h1.compareDocumentPosition(estado) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(
      estado.compareDocumentPosition(boton()!) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('hay una sola región live y las alertas dentro de ella no anidan roles', () => {
    crear();
    expect(el.querySelectorAll('[role="status"]')).toHaveLength(1);
    gateway.responder(crearPagina({ movimientos: [], totalAproximado: 0 }));
    render();
    expect(el.querySelectorAll('[role="status"]')).toHaveLength(1);
    expect(el.querySelector('[role="status"] [role]')).toBeNull();
    expect(texto()).toContain(VACIO);
  });

  it('el aviso de consolidación no anida roles dentro de la región live', () => {
    crear();
    gateway.responder(crearPagina({ consolidacionEnCurso: true }));
    render();
    expect(el.querySelectorAll('[role="status"]')).toHaveLength(1);
    expect(el.querySelector('[role="status"] [role]')).toBeNull();
    expect(el.querySelector('[role="status"]')!.textContent).toContain('cierre contable');
  });

  it('(l) al destruir la página no quedan temporizadores', () => {
    vi.useFakeTimers();
    crear();
    fallar({ tipo: 'LIMITE_EXCEDIDO', retryAfterSegundos: 5 });
    expect(vi.getTimerCount()).toBe(1);
    fixture.destroy();
    expect(vi.getTimerCount()).toBe(0);
  });
});
