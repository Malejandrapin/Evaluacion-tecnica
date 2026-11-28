export type DetalleError =
  | { readonly tipo: 'PARAMETRO_INVALIDO' }
  | { readonly tipo: 'SESION_VENCIDA' }
  | { readonly tipo: 'SIN_PERMISO_CUENTA' }
  | { readonly tipo: 'LIMITE_EXCEDIDO'; readonly retryAfterSegundos: number | null }
  | { readonly tipo: 'SERVICIO_NO_DISPONIBLE' }
  | { readonly tipo: 'RED' }
  | { readonly tipo: 'RESPUESTA_INVALIDA' }
  | { readonly tipo: 'DESCONOCIDO' };

/** El mensaje contiene solo el código, nunca cuerpo ni URL. */
export class ErrorConsultaMovimientos extends Error {
  constructor(readonly detalle: DetalleError) {
    super(detalle.tipo);
    this.name = 'ErrorConsultaMovimientos';
  }
}