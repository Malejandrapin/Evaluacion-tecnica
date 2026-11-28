export type CodigoErrorDto =
  | 'PARAMETRO_INVALIDO'
  | 'SESION_VENCIDA'
  | 'SIN_PERMISO_CUENTA'
  | 'LIMITE_EXCEDIDO'
  | 'SERVICIO_NO_DISPONIBLE';

export interface ErrorDto {
  codigo: CodigoErrorDto;
}