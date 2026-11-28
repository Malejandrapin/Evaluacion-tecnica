import { TestBed } from '@angular/core/testing';
import { CabeceraCuenta } from '@app/features/movimientos/adaptadores/entrada/ui/components/cabecera-cuenta/cabecera-cuenta';

describe('CabeceraCuenta', () => {
  function crear() {
    const fixture = TestBed.createComponent(CabeceraCuenta);
    fixture.componentRef.setInput('rango', 'Del 1 al 20 de noviembre de 2026');
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('muestra un único h1 con el título', () => {
    const el = crear();
    const h1s = el.querySelectorAll('h1');
    expect(h1s.length).toBe(1);
    expect(h1s[0].textContent?.trim()).toBe('Movimientos de la cuenta');
  });

  it('expone la cuenta de forma accesible y oculta la máscara', () => {
    const el = crear();
    expect(el.querySelector('.visually-hidden')?.textContent).toContain(
      'cuenta corriente terminada en 4471',
    );
    expect(el.querySelector('[aria-hidden="true"]')?.textContent).toBe('•••4471');
  });

  it('muestra titular, moneda y rango', () => {
    const texto = crear().textContent ?? '';
    expect(texto).toContain('Distribuidora La Sabana S.A.S.');
    expect(texto).toContain('COP');
    expect(texto).toContain('Del 1 al 20 de noviembre de 2026');
  });
});
