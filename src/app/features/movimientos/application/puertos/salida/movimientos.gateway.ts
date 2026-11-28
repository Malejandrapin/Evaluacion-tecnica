import { Observable } from 'rxjs';
import { PaginaMovimientos } from '../../../domain/pagina-movimientos';
import { ConsultaMovimientos } from '../../consulta';

/** Puerto de salida. Éxito: emite una vez y completa. Error: emite `ErrorConsultaMovimientos`. */
export abstract class MovimientosGateway {
  abstract listar(consulta: ConsultaMovimientos): Observable<PaginaMovimientos>;
}
