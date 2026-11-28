import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import {
  CUENTA_ACTIVA_MASCARA,
  CUENTA_ACTIVA_ULTIMOS_DIGITOS,
  CUENTA_ACTIVA_TITULAR,
} from '../../../../../../../core/config/cuenta-activa';

@Component({
  selector: 'app-cabecera-cuenta',
  templateUrl: './cabecera-cuenta.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CabeceraCuenta {
  /** Rango consultado en texto legible, p. ej. "Del 1 al 20 de noviembre de 2026". */
  readonly rango = input.required<string>();

  protected readonly mascara = CUENTA_ACTIVA_MASCARA;
  protected readonly ultimosDigitos = CUENTA_ACTIVA_ULTIMOS_DIGITOS;
  protected readonly titular = CUENTA_ACTIVA_TITULAR;
}
