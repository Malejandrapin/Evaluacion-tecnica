import { Observable } from 'rxjs';
import type { DatosBeneficiario, InscripcionExitosa } from '../../../domain/beneficiario';

export abstract class BeneficiariosGateway {
  abstract inscribir(
    datos: DatosBeneficiario,
    claveIdempotencia: string,
  ): Observable<InscripcionExitosa>;
}
