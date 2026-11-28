import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { finalize } from 'rxjs';
import { InscribirBeneficiario } from '../../../application/inscribir-beneficiario';
import type { DatosBeneficiario, TipoCuenta, TipoDocumento } from '../../../domain/beneficiario';
import { CATALOGO_ENTIDADES, tiposCuentaDeBanco } from '../../../domain/catalogo-entidades';
import {
  esBancoValido,
  esClaveDinamicaValida,
  esCorreoValido,
  esNombreBeneficiarioValido,
  esNumeroCuentaValido,
  esNumeroDocumentoValido,
  esTipoCuentaValido,
  esTipoDocumentoValido,
} from '../../../domain/validaciones-beneficiario';
import { PortalRedirector } from '../../../../../core/session/portal-redirector';

function validar(
  predicado: (valor: string, control: AbstractControl) => boolean,
  clave: string,
): ValidatorFn {
  return (control) => {
    const valor = String(control.value ?? '');
    return valor === '' || predicado(valor, control) ? null : { [clave]: true };
  };
}

function cuentasCoinciden(grupo: AbstractControl): ValidationErrors | null {
  const numeroCuenta = grupo.get('numeroCuenta')?.value;
  const confirmacion = grupo.get('confirmacionNumeroCuenta')?.value;
  if (typeof numeroCuenta !== 'string' || typeof confirmacion !== 'string' || confirmacion === '') {
    return null;
  }
  return numeroCuenta === confirmacion ? null : { cuentasNoCoinciden: true };
}

function crearClaveIdempotencia(): string {
  if (typeof globalThis.crypto.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

interface SolicitudPendiente {
  readonly clave: string;
  readonly datos: DatosBeneficiario;
  readonly serializada: string;
}

@Component({
  selector: 'app-inscripcion-page',
  imports: [ReactiveFormsModule],
  templateUrl: './inscripcion.page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InscripcionPage {
  private readonly inscribirBeneficiario = inject(InscribirBeneficiario);
  private readonly elemento = inject(ElementRef<HTMLElement>);
  private readonly portalRedirector = inject(PortalRedirector);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly catalogo = CATALOGO_ENTIDADES;
  protected readonly enviando = signal(false);
  protected readonly enviado = signal(false);
  protected readonly resultadoDesconocido = signal(false);
  protected readonly tokenBloqueado = signal(false);
  protected readonly mensajeEnvio = signal<string | null>(null);
  protected readonly beneficiarioId = signal<string | null>(null);
  private solicitudPendiente: SolicitudPendiente | null = null;
  private intentadoEnviar = false;

  protected readonly form = new FormGroup(
    {
      tipoDocumento: new FormControl<TipoDocumento | ''>('', {
        nonNullable: true,
        validators: [Validators.required, validar(esTipoDocumentoValido, 'tipoDocumentoInvalido')],
      }),
      numeroDocumento: new FormControl('', {
        nonNullable: true,
        validators: [
          Validators.required,
          validar(esNumeroDocumentoValido, 'numeroDocumentoInvalido'),
        ],
      }),
      nombre: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required, validar(esNombreBeneficiarioValido, 'nombreInvalido')],
      }),
      codigoBanco: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required, validar(esBancoValido, 'bancoInvalido')],
      }),
      tipoCuenta: new FormControl<TipoCuenta | ''>('', {
        nonNullable: true,
        validators: [
          Validators.required,
          validar((tipoCuenta, control) => {
            const codigoBanco = String(control.parent?.get('codigoBanco')?.value ?? '');
            return esTipoCuentaValido(codigoBanco, tipoCuenta);
          }, 'tipoCuentaInvalido'),
        ],
      }),
      numeroCuenta: new FormControl('', {
        nonNullable: true,
        validators: [
          Validators.required,
          validar((numeroCuenta, control) => {
            const tipoCuenta = String(control.parent?.get('tipoCuenta')?.value ?? '');
            return esNumeroCuentaValido(numeroCuenta, tipoCuenta);
          }, 'numeroCuentaInvalido'),
        ],
      }),
      confirmacionNumeroCuenta: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required],
      }),
      correoNotificacion: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required, validar(esCorreoValido, 'correoInvalido')],
      }),
      claveDinamica: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required, validar(esClaveDinamicaValida, 'claveInvalida')],
      }),
    },
    { validators: cuentasCoinciden },
  );

  constructor() {
    this.destroyRef.onDestroy(() => this.form.reset());
  }

  protected tiposCuentaDisponibles(): readonly TipoCuenta[] {
    return tiposCuentaDeBanco(this.form.controls.codigoBanco.value);
  }

  protected cambioBanco(): void {
    const tiposPermitidos = this.tiposCuentaDisponibles();
    if (!tiposPermitidos.includes(this.form.controls.tipoCuenta.value as TipoCuenta)) {
      this.form.controls.tipoCuenta.setValue('');
    }
    this.form.controls.tipoCuenta.updateValueAndValidity();
    this.form.controls.numeroCuenta.updateValueAndValidity();
    this.form.updateValueAndValidity();
  }

  protected cambioTipoCuenta(): void {
    this.form.controls.numeroCuenta.updateValueAndValidity();
    this.form.updateValueAndValidity();
  }

  protected mostrarError(campo: keyof typeof this.form.controls): boolean {
    const control = this.form.controls[campo];
    return control.invalid && (control.touched || this.intentadoEnviar);
  }

  protected mostrarErrorConfirmacion(): boolean {
    const control = this.form.controls.confirmacionNumeroCuenta;
    return (
      (control.invalid && (control.touched || this.intentadoEnviar)) ||
      (this.form.hasError('cuentasNoCoinciden') && (control.touched || this.intentadoEnviar))
    );
  }

  protected enviar(): void {
    if (this.enviando() || this.enviado()) return;

    if (!this.resultadoDesconocido()) {
      this.intentadoEnviar = true;
      this.form.markAllAsTouched();
      if (this.form.invalid) {
        const selector = this.form.hasError('cuentasNoCoinciden')
          ? '#confirmacionNumeroCuenta'
          : 'input.ng-invalid, select.ng-invalid';
        (this.elemento.nativeElement.querySelector(selector) as HTMLElement | null)?.focus();
        return;
      }
      this.solicitudPendiente = this.crearSolicitud();
    }

    const solicitud = this.solicitudPendiente;
    if (solicitud === null) {
      this.mensajeEnvio.set(
        'No se pudo preparar la inscripción. Revise los datos e intente de nuevo.',
      );
      return;
    }

    this.enviando.set(true);
    this.mensajeEnvio.set(null);
    this.inscribirBeneficiario
      .ejecutar(solicitud.datos, solicitud.clave)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.enviando.set(false)),
      )
      .subscribe({
        next: (respuesta) => {
          this.beneficiarioId.set(respuesta.beneficiarioId);
          this.enviado.set(true);
          this.resultadoDesconocido.set(false);
          this.intentadoEnviar = false;
          this.form.reset();
          this.solicitudPendiente = null;
        },
        error: (error: unknown) => this.manejarError(error),
      });
  }

  private crearSolicitud(): SolicitudPendiente {
    const valores = this.form.getRawValue();
    const datos: DatosBeneficiario = {
      tipoDocumento: valores.tipoDocumento as TipoDocumento,
      numeroDocumento: valores.numeroDocumento,
      nombre: valores.nombre,
      codigoBanco: valores.codigoBanco,
      tipoCuenta: valores.tipoCuenta as TipoCuenta,
      numeroCuenta: valores.numeroCuenta,
      correoNotificacion: valores.correoNotificacion,
      claveDinamica: valores.claveDinamica,
    };
    const serializada = JSON.stringify(datos);
    const clave =
      this.solicitudPendiente?.serializada === serializada
        ? this.solicitudPendiente.clave
        : crearClaveIdempotencia();
    return { clave, datos, serializada };
  }

  private manejarError(error: unknown): void {
    this.enviando.set(false);
    if (error instanceof HttpErrorResponse && error.status === 401) {
      this.portalRedirector.irAlPortal();
      return;
    }

    if (error instanceof HttpErrorResponse && (error.status === 0 || error.status >= 500)) {
      this.resultadoDesconocido.set(true);
      this.mensajeEnvio.set(
        'No fue posible confirmar la respuesta. Sus datos siguen en este formulario; reintente para consultar el mismo envío de forma segura.',
      );
      return;
    }

    this.resultadoDesconocido.set(false);
    this.form.controls.claveDinamica.reset();
    if (error instanceof HttpErrorResponse && error.error?.codigo === 'TOKEN_BLOQUEADO') {
      this.tokenBloqueado.set(true);
    }
    this.mensajeEnvio.set(this.mensajeDeError(error));
  }

  private mensajeDeError(error: unknown): string {
    if (!(error instanceof HttpErrorResponse)) {
      return 'No se pudo completar la inscripción. Intente nuevamente.';
    }
    const codigo = error.error?.codigo;
    switch (codigo) {
      case 'BENEFICIARIO_EXISTENTE':
        return `Esta cuenta ya está inscrita (referencia ${error.error.beneficiarioId}). Verifique los datos antes de continuar.`;
      case 'CLAVE_DINAMICA_INVALIDA':
        return `La clave dinámica no es válida. Le quedan ${error.error.intentosRestantes} intentos.`;
      case 'TOKEN_BLOQUEADO':
        return 'El token quedó bloqueado. Contacte al administrador de su empresa para continuar.';
      case 'CSRF_INVALIDO':
        return 'No fue posible validar la solicitud. Intente nuevamente; sus datos se conservaron.';
      case 'VALIDACION':
        return 'El servidor rechazó algunos datos. Revise los campos e intente nuevamente.';
      case 'LIMITE_EXCEDIDO':
        return 'Se alcanzó el límite de solicitudes. Espere un momento y reintente.';
      default:
        return error.status === 0
          ? 'No se pudo conectar con el banco. Revise su conexión e intente nuevamente.'
          : 'No se pudo completar la inscripción. Intente nuevamente.';
    }
  }
}
