import { TestBed } from '@angular/core/testing';
import { PORTAL_URL } from '@app/core/config/portal';
import { DetalleError } from '@app/features/movimientos/domain/errores-consulta';
import { PanelError } from '@app/features/movimientos/adaptadores/entrada/ui/components/panel-error/panel-error';

function crear(detalle: DetalleError, segundos = 0) {
  const fixture = TestBed.createComponent(PanelError);
  fixture.componentRef.setInput('detalle', detalle);
  fixture.componentRef.setInput('segundosRestantes', segundos);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  return {
    fixture,
    el,
    texto: el.textContent!.replace(/\s+/g, ' '),
    boton: el.querySelector('button') as HTMLButtonElement | null,
  };
}

describe('PanelError', () => {
  for (const tipo of ['SERVICIO_NO_DISPONIBLE', 'RED', 'DESCONOCIDO', 'RESPUESTA_INVALIDA'] as const) {
    it(`${tipo}: botón Reintentar habilitado que emite`, () => {
      const { fixture, boton } = crear({ tipo });
      let emitido = 0;
      fixture.componentInstance.reintentar.subscribe(() => emitido++);
      expect(boton!.textContent).toContain('Reintentar');
      expect(boton!.disabled).toBe(false);
      boton!.click();
      expect(emitido).toBe(1);
    });
  }

  it('SESION_VENCIDA: enlace al portal y sin botón', () => {
    const { el, texto, boton } = crear({ tipo: 'SESION_VENCIDA' });
    expect(texto).toContain('Vuelva al portal del banco para autenticarse de nuevo');
    const enlace = el.querySelector('a')!;
    expect(enlace.textContent).toContain('Volver al portal');
    expect(enlace.getAttribute('href')).toBe(PORTAL_URL);
    expect(boton).toBeNull();
  });

  it('SIN_PERMISO_CUENTA: sin botón y menciona al administrador', () => {
    const { texto, boton } = crear({ tipo: 'SIN_PERMISO_CUENTA' });
    expect(boton).toBeNull();
    expect(texto).toContain('administrador');
  });

  it('LIMITE_EXCEDIDO con 3 s: botón deshabilitado y texto con 3', () => {
    const { texto, boton } = crear({ tipo: 'LIMITE_EXCEDIDO', retryAfterSegundos: 3 }, 3);
    expect(boton!.disabled).toBe(true);
    expect(texto).toContain('3 segundos');
  });

  it('LIMITE_EXCEDIDO con 0 s: botón habilitado', () => {
    const { boton } = crear({ tipo: 'LIMITE_EXCEDIDO', retryAfterSegundos: 3 }, 0);
    expect(boton!.disabled).toBe(false);
  });

  it('PARAMETRO_INVALIDO: sin botón y pide revisar el rango', () => {
    const { texto, boton } = crear({ tipo: 'PARAMETRO_INVALIDO' });
    expect(boton).toBeNull();
    expect(texto).toContain('rango');
  });

  it('ningún caso muestra detalles técnicos y todos indican que los datos anteriores no se muestran', () => {
    const detalles: DetalleError[] = [
      { tipo: 'PARAMETRO_INVALIDO' },
      { tipo: 'SESION_VENCIDA' },
      { tipo: 'SIN_PERMISO_CUENTA' },
      { tipo: 'LIMITE_EXCEDIDO', retryAfterSegundos: null },
      { tipo: 'SERVICIO_NO_DISPONIBLE' },
      { tipo: 'RED' },
      { tipo: 'RESPUESTA_INVALIDA' },
      { tipo: 'DESCONOCIDO' },
    ];
    for (const d of detalles) {
      const { texto, fixture } = crear(d, 5);
      expect(texto).not.toMatch(/401|503|Error:/);
      expect(texto).toContain('Los datos anteriores no se muestran');
      fixture.destroy();
    }
  });
});
