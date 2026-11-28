import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, throwError } from 'rxjs';
import { BASE_API } from '../../../../../core/config/api';
import type { ConsultaMovimientos } from '../../../application/consulta';
import { MovimientosGateway } from '../../../application/puertos/salida/movimientos.gateway';
import { ErrorConsultaMovimientos } from '../../../domain/errores-consulta';
import type { PaginaMovimientos } from '../../../domain/pagina-movimientos';
import { clasificarErrorHttp } from './clasificar-error-http';
import { mapearPagina } from './movimiento.mapper';

/** Adaptador de salida HTTP. Sin estado ni caché; cancelar la suscripción cancela la petición. */
@Injectable()
export class HttpMovimientosGateway extends MovimientosGateway {
  private readonly http = inject(HttpClient);

  listar(consulta: ConsultaMovimientos): Observable<PaginaMovimientos> {
    let params = new HttpParams()
      .set('desde', consulta.desde)
      .set('hasta', consulta.hasta)
      .set('limite', String(consulta.limite));
    if (consulta.texto !== null) params = params.set('texto', consulta.texto);
    if (consulta.cursor !== null) params = params.set('cursor', consulta.cursor);

    const url = `${BASE_API}/cuentas/${encodeURIComponent(consulta.cuentaId)}/movimientos`;
    return this.http.get<unknown>(url, { params }).pipe(
      map((cuerpo) => mapearPagina(cuerpo)),
      catchError((e: unknown) =>
        throwError(() =>
          e instanceof ErrorConsultaMovimientos
            ? e
            : e instanceof HttpErrorResponse
              ? clasificarErrorHttp(e)
              : new ErrorConsultaMovimientos({ tipo: 'DESCONOCIDO' }),
        ),
      ),
    );
  }
}
