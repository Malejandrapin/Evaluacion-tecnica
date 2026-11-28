import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Alerta, VarianteAlerta } from '@app/shared/ui/alerta/alerta';

@Component({
  imports: [Alerta],
  template: `<app-alerta [variante]="variante()" [anunciar]="anunciar()">
    <span alertaTitulo>Título</span>
    <span class="cuerpo">Contenido</span>
  </app-alerta>`,
})
class Anfitrion {
  readonly variante = signal<VarianteAlerta>('info');
  readonly anunciar = signal(true);
}

describe('Alerta', () => {
  function crear(variante: VarianteAlerta) {
    const fixture = TestBed.createComponent(Anfitrion);
    fixture.componentInstance.variante.set(variante);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('la variante error usa role="alert"', () => {
    const el = crear('error');
    const caja = el.querySelector('.alerta')!;
    expect(caja.getAttribute('role')).toBe('alert');
    expect(caja.classList).toContain('alerta--error');
  });

  it.each(['info', 'advertencia'] as const)('la variante %s usa role="status"', (v) => {
    const caja = crear(v).querySelector('.alerta')!;
    expect(caja.getAttribute('role')).toBe('status');
    expect(caja.classList).toContain(`alerta--${v}`);
  });

  it('con anunciar=false las variantes no error no tienen rol, pero error conserva role="alert"', () => {
    const fixture = TestBed.createComponent(Anfitrion);
    fixture.componentInstance.anunciar.set(false);
    fixture.componentInstance.variante.set('info');
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.alerta')!.hasAttribute('role')).toBe(false);
    fixture.componentInstance.variante.set('error');
    fixture.detectChanges();
    expect(el.querySelector('.alerta')!.getAttribute('role')).toBe('alert');
  });

  it('proyecta título y contenido', () => {
    const el = crear('info');
    expect(el.querySelector('.alerta__titulo')?.textContent).toContain('Título');
    expect(el.querySelector('.alerta__contenido .cuerpo')?.textContent).toBe('Contenido');
  });
});
