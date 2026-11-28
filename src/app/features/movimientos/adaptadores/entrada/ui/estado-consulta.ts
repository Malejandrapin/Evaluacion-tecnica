import { DetalleError } from '../../../domain/errores-consulta';
import { PaginaMovimientos } from '../../../domain/pagina-movimientos';

export type EstadoConsulta =
  | { readonly tipo: 'inactivo' }
  | { readonly tipo: 'cargando' }
  | { readonly tipo: 'exitoso'; readonly pagina: PaginaMovimientos }
  | { readonly tipo: 'vacio'; readonly pagina: PaginaMovimientos }
  | { readonly tipo: 'error'; readonly detalle: DetalleError };
