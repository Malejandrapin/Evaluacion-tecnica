import { TestBed } from '@angular/core/testing';
import { AvisoConsolidacion } from '@app/features/movimientos/adaptadores/entrada/ui/components/aviso-consolidacion/aviso-consolidacion';

describe('AvisoConsolidacion', () => {
  function texto(): { el: HTMLElement; t: string } {
    const fixture = TestBed.createComponent(AvisoConsolidacion);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    return { el, t: el.textContent!.replace(/\s+/g, ' ') };
  }

  it('informa del cierre contable en curso y que la lista puede estar incompleta', () => {
    const { t } = texto();
    expect(t).toContain('cierre contable está en curso');
    expect(t).toContain('movimientos del día anterior');
    expect(t).toContain('incompleta');
    expect(t).toContain('Vuelva a consultar después de las 00:30.');
    expect(t).toContain('Puede usar “Volver a consultar” para actualizar los resultados.');
  });

  it('no afirma que no existan movimientos ni usa el mensaje de vacío', () => {
    const { el, t } = texto();
    expect(t.toLowerCase()).not.toContain('no existen movimientos');
    expect(t).not.toContain('No se encontraron');
    expect(el.querySelector('[role="alert"]')).toBeNull();
  });
});
