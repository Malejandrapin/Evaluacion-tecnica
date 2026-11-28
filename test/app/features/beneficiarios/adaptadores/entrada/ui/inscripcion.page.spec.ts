import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Subject, type Observable } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PortalRedirector } from '@app/core/session/portal-redirector';
import type {
  DatosBeneficiario,
  InscripcionExitosa,
} from '@app/features/beneficiarios/domain/beneficiario';
import { BeneficiariosGateway } from '@app/features/beneficiarios/application/puertos/salida/beneficiarios.gateway';
import { InscripcionPage } from '@app/features/beneficiarios/adaptadores/entrada/ui/inscripcion.page';

class BeneficiariosGatewayFalso extends BeneficiariosGateway {
  readonly llamadas: {
    readonly datos: DatosBeneficiario;
    readonly clave: string;
    readonly respuesta: Subject<InscripcionExitosa>;
  }[] = [];

  inscribir(datos: DatosBeneficiario, clave: string): Observable<InscripcionExitosa> {
    const respuesta = new Subject<InscripcionExitosa>();
    this.llamadas.push({ datos, clave, respuesta });
    return respuesta.asObservable();
  }
}

describe('InscripcionPage', () => {
  let gateway: BeneficiariosGatewayFalso;
  let redirector: { irAlPortal: ReturnType<typeof vi.fn> };
  let fixture: ComponentFixture<InscripcionPage>;
  let elemento: HTMLElement;

  beforeEach(() => {
    gateway = new BeneficiariosGatewayFalso();
    redirector = { irAlPortal: vi.fn() };
    TestBed.configureTestingModule({
      imports: [InscripcionPage],
      providers: [
        { provide: BeneficiariosGateway, useValue: gateway },
        { provide: PortalRedirector, useValue: redirector },
      ],
    });
    fixture = TestBed.createComponent(InscripcionPage);
    elemento = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  function seleccionar(id: string, valor: string): void {
    const control = elemento.querySelector<HTMLSelectElement>(`#${id}`)!;
    control.value = valor;
    control.dispatchEvent(new Event('change', { bubbles: true }));
    fixture.detectChanges();
  }

  function ingresar(id: string, valor: string): void {
    const control = elemento.querySelector<HTMLInputElement>(`#${id}`)!;
    control.value = valor;
    control.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
  }

  function completarFormulario(claveDinamica = '123456'): void {
    seleccionar('tipoDocumento', 'CC');
    ingresar('numeroDocumento', '12345678');
    ingresar('nombre', 'María & Cía');
    seleccionar('codigoBanco', '0106');
    seleccionar('tipoCuenta', 'AHORROS');
    ingresar('numeroCuenta', '123456789012');
    ingresar('confirmacionNumeroCuenta', '123456789012');
    ingresar('correoNotificacion', 'tesoreria@example.com');
    ingresar('claveDinamica', claveDinamica);
  }

  function enviar(): void {
    elemento.querySelector<HTMLButtonElement>('button[type="submit"]')!.click();
    fixture.detectChanges();
  }

  it('presenta un formulario etiquetado y valida campos requeridos antes de enviar', () => {
    expect(elemento.querySelectorAll('h1')).toHaveLength(1);
    const controles = Array.from(
      elemento.querySelectorAll<HTMLInputElement | HTMLSelectElement>('input, select'),
    );
    expect(controles.length).toBeGreaterThanOrEqual(9);
    for (const control of controles) {
      expect(control.required).toBe(true);
      expect(elemento.querySelector(`label[for="${control.id}"]`)).not.toBeNull();
    }

    enviar();
    expect(gateway.llamadas).toHaveLength(0);
    expect(elemento.querySelector('#error-numeroDocumento')).not.toBeNull();
    expect(elemento.querySelector('#numeroDocumento')?.getAttribute('aria-invalid')).toBe('true');
    expect(elemento.querySelector('#numeroDocumento')?.getAttribute('aria-describedby')).toContain(
      'error-numeroDocumento',
    );
    expect(document.activeElement?.id).toBe('tipoDocumento');
  });

  it('ajusta tipos de cuenta al catálogo y comprueba la repetición del número', () => {
    seleccionar('codigoBanco', '0201');
    const opciones = Array.from(elemento.querySelectorAll<HTMLSelectElement>('#tipoCuenta option'));
    expect(opciones.map((opcion) => opcion.value)).toEqual(['', 'DEPOSITO_ELECTRONICO']);

    seleccionar('tipoCuenta', 'DEPOSITO_ELECTRONICO');
    ingresar('numeroCuenta', '2123456789');
    ingresar('confirmacionNumeroCuenta', '2123456789');
    enviar();
    expect(gateway.llamadas).toHaveLength(0);
    expect(elemento.querySelector('#error-numeroCuenta')).not.toBeNull();

    seleccionar('codigoBanco', '0101');
    expect(elemento.querySelector<HTMLSelectElement>('#tipoCuenta')!.value).toBe('');
  });

  it('anuncia la diferencia entre cuentas y enfoca el campo de confirmación', () => {
    completarFormulario();
    ingresar('confirmacionNumeroCuenta', '123456789013');
    enviar();

    expect(gateway.llamadas).toHaveLength(0);
    expect(elemento.querySelector('#error-confirmacion')?.textContent).toContain(
      'Los números de cuenta no coinciden',
    );
    expect(document.activeElement?.id).toBe('confirmacionNumeroCuenta');
  });

  it('ignora doble clic y reintenta una respuesta de red incierta con la misma clave y datos', () => {
    completarFormulario();
    enviar();
    enviar();
    expect(gateway.llamadas).toHaveLength(1);
    const primerEnvio = gateway.llamadas[0];
    expect(primerEnvio.datos.numeroCuenta).toBe('123456789012');
    expect(primerEnvio.datos.claveDinamica).toBe('123456');
    expect(primerEnvio.clave).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
    expect(primerEnvio.datos).not.toHaveProperty('confirmacionNumeroCuenta');

    primerEnvio.respuesta.error(new HttpErrorResponse({ status: 0 }));
    fixture.detectChanges();
    expect(elemento.textContent).toContain(
      'reintente para consultar el mismo envío de forma segura',
    );
    expect(elemento.querySelector('fieldset')?.disabled).toBe(true);
    expect(elemento.querySelector<HTMLInputElement>('#numeroDocumento')?.value).toBe('12345678');

    enviar();
    expect(gateway.llamadas).toHaveLength(2);
    expect(gateway.llamadas[1].clave).toBe(primerEnvio.clave);
    expect(gateway.llamadas[1].datos).toEqual(primerEnvio.datos);
    gateway.llamadas[1].respuesta.next({
      beneficiarioId: 'BEN-77121',
      estado: 'PENDIENTE_ACTIVACION',
      activoDesde: '2026-11-27T23:30:00-05:00',
    });
    fixture.detectChanges();

    expect(elemento.textContent).toContain('BEN-77121');
    expect(elemento.querySelector<HTMLInputElement>('#numeroDocumento')?.value).toBe('');
    expect(elemento.querySelector('.campo__error')).toBeNull();
    expect(window.localStorage.getItem('beneficiario')).toBeNull();
    expect(window.sessionStorage.getItem('beneficiario')).toBeNull();
  });

  it('inicia un nuevo envío cuando cambia la clave dinámica y redirige si vence la sesión', () => {
    completarFormulario();
    enviar();
    gateway.llamadas[0].respuesta.error(
      new HttpErrorResponse({
        status: 422,
        error: { codigo: 'CLAVE_DINAMICA_INVALIDA', intentosRestantes: 2 },
      }),
    );
    fixture.detectChanges();
    expect(elemento.textContent).toContain('Le quedan 2 intentos');

    ingresar('claveDinamica', '654321');
    enviar();
    expect(gateway.llamadas).toHaveLength(2);
    expect(gateway.llamadas[1].clave).not.toBe(gateway.llamadas[0].clave);

    gateway.llamadas[1].respuesta.error(
      new HttpErrorResponse({ status: 401, error: { codigo: 'SESION_VENCIDA' } }),
    );
    expect(redirector.irAlPortal).toHaveBeenCalledOnce();
  });

  it('bloquea nuevos envíos si el servidor bloquea el token dinámico', () => {
    completarFormulario();
    enviar();
    gateway.llamadas[0].respuesta.error(
      new HttpErrorResponse({ status: 423, error: { codigo: 'TOKEN_BLOQUEADO' } }),
    );
    fixture.detectChanges();

    expect(elemento.textContent).toContain('El token quedó bloqueado');
    expect(elemento.querySelector<HTMLButtonElement>('button[type="submit"]')?.disabled).toBe(true);
    expect(elemento.querySelector('fieldset')?.disabled).toBe(true);
  });

  it('mantiene los datos en memoria mientras se consulta el token, sin persistir campos protegidos', () => {
    completarFormulario();
    expect(elemento.querySelector<HTMLInputElement>('#numeroDocumento')?.autocomplete).toBe('off');
    expect(elemento.querySelector<HTMLInputElement>('#numeroCuenta')?.autocomplete).toBe('off');
    expect(
      elemento.querySelector<HTMLInputElement>('#confirmacionNumeroCuenta')?.autocomplete,
    ).toBe('off');
    expect(elemento.querySelector<HTMLInputElement>('#claveDinamica')?.autocomplete).toBe(
      'one-time-code',
    );
    expect(window.localStorage.getItem('beneficiario')).toBeNull();
    expect(window.sessionStorage.getItem('beneficiario')).toBeNull();
    expect(gateway.llamadas).toHaveLength(0);
  });
});
