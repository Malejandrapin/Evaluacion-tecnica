import { TestBed } from '@angular/core/testing';
import { MOVIMIENTOS_EJEMPLO, crearMovimientos } from '@testing/fixtures/movimientos.fixture';
import type { Movimiento } from '@app/features/movimientos/domain/movimiento';
import { TablaMovimientos } from '@app/features/movimientos/adaptadores/entrada/ui/components/tabla-movimientos/tabla-movimientos';

describe('TablaMovimientos', () => {
  function crear(
    movimientos: readonly Movimiento[],
    extra: { siguienteCursor?: string | null; total?: number } = {},
  ) {
    const fixture = TestBed.createComponent(TablaMovimientos);
    fixture.componentRef.setInput('movimientos', movimientos);
    fixture.componentRef.setInput('totalAproximado', extra.total ?? movimientos.length);
    fixture.componentRef.setInput('siguienteCursor', extra.siguienteCursor ?? null);
    fixture.componentRef.setInput('rango', 'Del 1 al 20 de noviembre de 2026');
    fixture.detectChanges();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  it('tiene table con caption y seis th scope=col', () => {
    const { el } = crear(MOVIMIENTOS_EJEMPLO);
    expect(el.querySelector('table > caption')?.textContent).toContain(
      'cuenta corriente terminada en 4471',
    );
    const ths = el.querySelectorAll('thead th[scope="col"]');
    expect(ths.length).toBe(6);
    expect(el.querySelector('thead th abbr[title="pesos colombianos"]')?.textContent).toBe('COP');
  });

  it('muestra una fila por movimiento con sus datos', () => {
    const { el } = crear(MOVIMIENTOS_EJEMPLO);
    const filas = el.querySelectorAll('tbody tr');
    expect(filas.length).toBe(5);
    const primera = filas[0].textContent ?? '';
    expect(primera).toContain('RECAUDO PSE');
    expect(primera).toContain('RC-448120');
    expect(primera).toContain('Crédito (suma)');
    expect(primera).toContain('COP 1.870.000,00');
    expect(primera).toContain('Aplicado');
    expect(primera).not.toContain('no afecta el saldo');
    expect(filas[1].textContent).toContain('Débito (resta)');
    expect(filas[2].textContent).toContain('Reversado');
    expect(filas[2].textContent).toContain('no afecta el saldo');
  });

  it('renderiza la descripción como texto literal', () => {
    const { el } = crear(MOVIMIENTOS_EJEMPLO);
    expect(el.textContent).toContain('RECAUDO OFICINA FACT 8812 <ORION & CIA>');
    expect(el.querySelector('orion')).toBeNull();
  });

  it('virtualiza la lista y mantiene en el DOM solo las filas visibles', () => {
    const { el } = crear(crearMovimientos(100));
    expect(el.querySelectorAll('tbody tr:not(.tabla-movimientos__separador)').length).toBe(24);
    expect(el.querySelector('.tabla-movimientos__separador')).not.toBeNull();
  });

  it('mantiene acotado el DOM y permite desplazarse por 50.000 movimientos', () => {
    const { fixture, el } = crear(crearMovimientos(50_000), { total: 50_000 });
    const viewport = el.querySelector('[role="region"]') as HTMLDivElement;
    expect(el.querySelectorAll('tbody tr:not(.tabla-movimientos__separador)')).toHaveLength(24);

    viewport.scrollTop = 5000 * 64;
    viewport.dispatchEvent(new Event('scroll'));
    fixture.detectChanges();

    expect(el.querySelectorAll('tbody tr:not(.tabla-movimientos__separador)').length).toBeLessThan(
      40,
    );
    expect(el.querySelector('tbody tr:not(.tabla-movimientos__separador)')?.textContent).toContain(
      'RF-004991',
    );
  });

  it('muestra el texto de completitud solo si hay siguienteCursor', () => {
    const sin = crear(crearMovimientos(3), { total: 3 }).el.textContent ?? '';
    expect(sin).toContain('Coincidencias aproximadas: 3');
    const con = crear(crearMovimientos(3), { siguienteCursor: 'abc', total: 250 }).el.textContent;
    expect(con).toContain('Se han cargado 3 de aproximadamente 250 movimientos');
    expect(con).toContain('se cargarán automáticamente');
  });

  it('conserva la fila de DOM por id al reemplazar la lista', () => {
    const lista = crearMovimientos(3);
    const { fixture, el } = crear(lista);
    const antes = el.querySelector('tbody tr');
    fixture.componentRef.setInput('movimientos', [lista[0], ...crearMovimientos(5).slice(3)]);
    fixture.detectChanges();
    expect(el.querySelector('tbody tr')).toBe(antes);
  });
});
