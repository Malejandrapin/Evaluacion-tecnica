import { Observable, Subject } from 'rxjs';
import { ConsultaMovimientos } from '../../app/features/movimientos/application/consulta';
import { MovimientosGateway } from '../../app/features/movimientos/application/puertos/salida/movimientos.gateway';
import { PaginaMovimientos } from '../../app/features/movimientos/domain/pagina-movimientos';

/** Gateway falso: cada llamada a `listar` crea un `Subject` que la prueba controla. */
export class FakeMovimientosGateway extends MovimientosGateway {
  readonly consultas: ConsultaMovimientos[] = [];
  readonly llamadas: Subject<PaginaMovimientos>[] = [];

  listar(consulta: ConsultaMovimientos): Observable<PaginaMovimientos> {
    this.consultas.push(consulta);
    const sujeto = new Subject<PaginaMovimientos>();
    this.llamadas.push(sujeto);
    return sujeto.asObservable();
  }

  get ultimaLlamada(): Subject<PaginaMovimientos> {
    return this.llamadas[this.llamadas.length - 1];
  }

  /** Emite la página y completa la llamada indicada (por defecto, la última). */
  responder(pagina: PaginaMovimientos, indice = this.llamadas.length - 1): void {
    this.llamadas[indice].next(pagina);
    this.llamadas[indice].complete();
  }

  fallar(error: unknown, indice = this.llamadas.length - 1): void {
    this.llamadas[indice].error(error);
  }
}
