import { TestBed } from '@angular/core/testing';
import { Etiqueta } from '@app/shared/ui/etiqueta/etiqueta';

describe('Etiqueta', () => {
  function crear(texto: string, simbolo: string, tono?: 'positiva' | 'negativa' | 'neutra') {
    const fixture = TestBed.createComponent(Etiqueta);
    fixture.componentRef.setInput('texto', texto);
    fixture.componentRef.setInput('simbolo', simbolo);
    if (tono) fixture.componentRef.setInput('tono', tono);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('muestra el texto y un símbolo aria-hidden', () => {
    const el = crear('Crédito', '+', 'positiva');
    const simbolo = el.querySelector('.etiqueta__simbolo')!;
    expect(simbolo.getAttribute('aria-hidden')).toBe('true');
    expect(simbolo.textContent).toBe('+');
    expect(el.textContent).toContain('Crédito');
    expect(el.querySelector('.etiqueta')?.classList).toContain('etiqueta--positiva');
  });

  it('usa el tono neutro por defecto', () => {
    const el = crear('Consolidado', '✓');
    expect(el.querySelector('.etiqueta')?.classList).toContain('etiqueta--neutra');
  });
});
