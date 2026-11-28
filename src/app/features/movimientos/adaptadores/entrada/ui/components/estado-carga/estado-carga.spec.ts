import { TestBed } from '@angular/core/testing';
import { EstadoCarga } from './estado-carga';

describe('EstadoCarga', () => {
  function crear(): HTMLElement {
    const fixture = TestBed.createComponent(EstadoCarga);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('muestra el texto sin aportar región live propia (la aporta la página)', () => {
    const el = crear();
    expect(el.querySelector('.estado-carga__texto')!.textContent).toContain('Consultando movimientos…');
    expect(el.querySelector('[role]')).toBeNull();
  });

  it('el contenedor declara aria-busy="true"', () => {
    expect(crear().querySelector('.estado-carga')!.getAttribute('aria-busy')).toBe('true');
  });

  it('el esqueleto de 6 columnas está oculto a tecnologías de apoyo', () => {
    const esqueleto = crear().querySelector('.esqueleto')!;
    expect(esqueleto.getAttribute('aria-hidden')).toBe('true');
    esqueleto.querySelectorAll('.esqueleto__fila').forEach((f) =>
      expect(f.querySelectorAll('.esqueleto__celda').length).toBe(6),
    );
  });
});
