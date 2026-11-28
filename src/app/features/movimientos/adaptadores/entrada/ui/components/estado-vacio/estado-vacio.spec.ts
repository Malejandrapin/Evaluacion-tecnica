import { TestBed } from '@angular/core/testing';
import { EstadoVacio } from './estado-vacio';

describe('EstadoVacio', () => {
  it('muestra el mensaje de rango sin movimientos y no usa role="alert"', () => {
    const fixture = TestBed.createComponent(EstadoVacio);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const texto = el.textContent!.replace(/\s+/g, ' ');
    expect(texto).toContain(
      'No se encontraron movimientos para el rango consultado. Revise el rango de fechas o los criterios de búsqueda.',
    );
    expect(el.querySelector('[role="alert"]')).toBeNull();
  });
});
