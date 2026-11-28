import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BASE_API } from '@app/core/config/api';
import { BeneficiariosGateway } from '@app/features/beneficiarios/application/puertos/salida/beneficiarios.gateway';
import type {
  DatosBeneficiario,
  InscripcionExitosa,
} from '@app/features/beneficiarios/domain/beneficiario';
import { HttpBeneficiariosGateway } from '@app/features/beneficiarios/adaptadores/salida/http/http-beneficiarios.gateway';

const datos: DatosBeneficiario = {
  tipoDocumento: 'CC',
  numeroDocumento: '12345678',
  nombre: 'María & Cía',
  codigoBanco: '0106',
  tipoCuenta: 'AHORROS',
  numeroCuenta: '123456789012',
  correoNotificacion: 'tesoreria@example.com',
  claveDinamica: '123456',
};

describe('HttpBeneficiariosGateway', () => {
  let gateway: BeneficiariosGateway;
  let http: HttpTestingController;

  beforeEach(() => {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]');
    if (meta === null) {
      const nuevaMeta = document.createElement('meta');
      nuevaMeta.name = 'csrf-token';
      nuevaMeta.content = 'csrf-inicial-de-prueba';
      document.head.append(nuevaMeta);
    } else {
      meta.content = 'csrf-inicial-de-prueba';
    }

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: BeneficiariosGateway, useClass: HttpBeneficiariosGateway },
      ],
    });
    gateway = TestBed.inject(BeneficiariosGateway);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    document.querySelector('meta[name="csrf-token"]')?.remove();
  });

  it('renueva sesión primero y envía el CSRF rotado y una clave idempotente sin Authorization', () => {
    let resultado: InscripcionExitosa | undefined;
    gateway.inscribir(datos, '550e8400-e29b-41d4-a716-446655440000').subscribe((respuesta) => {
      resultado = respuesta;
    });

    const renovacion = http.expectOne(`${BASE_API}/sesion/renovar`);
    expect(renovacion.request.method).toBe('POST');
    expect(renovacion.request.headers.get('X-CSRF-Token')).toBe('csrf-inicial-de-prueba');
    expect(renovacion.request.headers.has('Authorization')).toBe(false);
    renovacion.flush({ venceEn: '2026-11-28T00:00:00-05:00', csrfToken: 'csrf-rotado' });

    const inscripcion = http.expectOne(`${BASE_API}/beneficiarios`);
    expect(inscripcion.request.method).toBe('POST');
    expect(inscripcion.request.headers.get('X-CSRF-Token')).toBe('csrf-rotado');
    expect(inscripcion.request.headers.get('Idempotency-Key')).toBe(
      '550e8400-e29b-41d4-a716-446655440000',
    );
    expect(inscripcion.request.headers.has('Authorization')).toBe(false);
    expect(inscripcion.request.body).toEqual(datos);
    inscripcion.flush({
      beneficiarioId: 'BEN-77120',
      estado: 'PENDIENTE_ACTIVACION',
      activoDesde: '2026-11-28T00:30:00-05:00',
    });

    expect(resultado?.beneficiarioId).toBe('BEN-77120');
  });

  it('no envía la inscripción si falla la renovación de sesión', () => {
    let error: unknown;
    gateway.inscribir(datos, '550e8400-e29b-41d4-a716-446655440000').subscribe({
      error: (respuesta: unknown) => (error = respuesta),
    });
    http
      .expectOne(`${BASE_API}/sesion/renovar`)
      .flush({ codigo: 'SESION_VENCIDA' }, { status: 401, statusText: 'Unauthorized' });
    http.expectNone(`${BASE_API}/beneficiarios`);
    expect(error).toBeDefined();
  });
});
