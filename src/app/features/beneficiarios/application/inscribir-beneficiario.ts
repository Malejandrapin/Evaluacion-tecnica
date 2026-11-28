import { Injectable, inject } from '@angular/core';
import { BeneficiariosGateway } from './puertos/salida/beneficiarios.gateway';
import type { DatosBeneficiario } from '../domain/beneficiario';

@Injectable({ providedIn: 'root' })
export class InscribirBeneficiario {
  private readonly gateway = inject(BeneficiariosGateway);

  ejecutar(datos: DatosBeneficiario, claveIdempotencia: string) {
    return this.gateway.inscribir(datos, claveIdempotencia);
  }
}
