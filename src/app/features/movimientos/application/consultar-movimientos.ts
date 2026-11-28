import { Injectable, inject } from '@angular/core';
import { Observable, defer, map } from 'rxjs';
import { ConsultaMovimientos, ResultadoConsulta, normalizarConsulta } from './consulta';
import { MovimientosGateway } from './puertos/salida/movimientos.gateway';

/** Puerto de entrada del núcleo: normaliza la consulta, llama al gateway y clasifica el resultado. */
@Injectable({ providedIn: 'root' })
export class ConsultarMovimientos {
  private readonly gateway = inject(MovimientosGateway);

  ejecutar(parcial: Partial<ConsultaMovimientos> & { cuentaId: string }): Observable<ResultadoConsulta> {
    // defer: un parámetro inválido se emite como error del Observable, sin llamar al gateway.
    return defer(() => this.gateway.listar(normalizarConsulta(parcial))).pipe(
      map((pagina): ResultadoConsulta => {
        const vacio = pagina.movimientos.length === 0 && !pagina.consolidacionEnCurso;
        return { tipo: vacio ? 'vacio' : 'exitoso', pagina };
      }),
    );
  }
}
