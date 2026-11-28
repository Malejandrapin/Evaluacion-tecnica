import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map, switchMap, tap, throwError } from 'rxjs';
import type {
  InscribirBeneficiarioRequestDto,
  RenovarSesionRequestDto,
} from '../../../../../api-contracts/beneficiarios.dto';
import { BASE_API } from '../../../../../core/config/api';
import { TokenCsrfStore } from '../../../../../core/csrf/token-csrf.store';
import type { DatosBeneficiario, InscripcionExitosa } from '../../../domain/beneficiario';
import { BeneficiariosGateway } from '../../../application/puertos/salida/beneficiarios.gateway';

function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

function leerTokenRenovado(respuesta: unknown): string {
  if (
    !esObjeto(respuesta) ||
    typeof respuesta['csrfToken'] !== 'string' ||
    respuesta['csrfToken'].trim() === ''
  ) {
    throw new Error('La respuesta de renovación de sesión no contiene un token CSRF válido.');
  }
  return respuesta['csrfToken'];
}

function mapearInscripcion(respuesta: unknown): InscripcionExitosa {
  if (
    !esObjeto(respuesta) ||
    typeof respuesta['beneficiarioId'] !== 'string' ||
    respuesta['estado'] !== 'PENDIENTE_ACTIVACION' ||
    typeof respuesta['activoDesde'] !== 'string' ||
    Number.isNaN(Date.parse(respuesta['activoDesde']))
  ) {
    throw new Error('La respuesta de inscripción no cumple el contrato esperado.');
  }
  return {
    beneficiarioId: respuesta['beneficiarioId'],
    estado: 'PENDIENTE_ACTIVACION',
    activoDesde: respuesta['activoDesde'],
  };
}

@Injectable()
export class HttpBeneficiariosGateway extends BeneficiariosGateway {
  private readonly http = inject(HttpClient);
  private readonly tokenCsrf = inject(TokenCsrfStore);

  inscribir(datos: DatosBeneficiario, claveIdempotencia: string): Observable<InscripcionExitosa> {
    const tokenActual = this.tokenCsrf.obtener();
    if (tokenActual === null) {
      return throwError(() => new Error('No se encontró el token CSRF de la página.'));
    }

    const cabeceraInicial = new HttpHeaders({ 'X-CSRF-Token': tokenActual });
    const renovacion: RenovarSesionRequestDto = {};
    return this.http
      .post<unknown>(`${BASE_API}/sesion/renovar`, renovacion, { headers: cabeceraInicial })
      .pipe(
        map(leerTokenRenovado),
        tap((token) => this.tokenCsrf.actualizar(token)),
        switchMap((token) => {
          const cabeceras = new HttpHeaders({
            'X-CSRF-Token': token,
            'Idempotency-Key': claveIdempotencia,
          });
          const solicitud: InscribirBeneficiarioRequestDto = datos;
          return this.http.post<unknown>(`${BASE_API}/beneficiarios`, solicitud, {
            headers: cabeceras,
          });
        }),
        map(mapearInscripcion),
      );
  }
}
