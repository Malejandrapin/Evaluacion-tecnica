export type TipoDocumentoDto = 'NIT' | 'CC' | 'CE' | 'PPT';
export type TipoCuentaDto = 'AHORROS' | 'CORRIENTE' | 'DEPOSITO_ELECTRONICO';

export interface InscribirBeneficiarioRequestDto {
  tipoDocumento: TipoDocumentoDto;
  numeroDocumento: string;
  nombre: string;
  codigoBanco: string;
  tipoCuenta: TipoCuentaDto;
  numeroCuenta: string;
  correoNotificacion: string;
  claveDinamica: string;
}

export interface BeneficiarioInscritoDto {
  beneficiarioId: string;
  estado: 'PENDIENTE_ACTIVACION';
  activoDesde: string;
}

export interface ErrorCampoDto {
  campo: string;
  mensaje: string;
}

export type ErrorBeneficiarioDto =
  | { codigo: 'VALIDACION'; errores: ErrorCampoDto[] }
  | { codigo: 'SESION_VENCIDA' }
  | { codigo: 'CSRF_INVALIDO' }
  | { codigo: 'BENEFICIARIO_EXISTENTE'; beneficiarioId: string }
  | { codigo: 'CLAVE_DINAMICA_INVALIDA'; intentosRestantes: number }
  | { codigo: 'TOKEN_BLOQUEADO' }
  | { codigo: 'LIMITE_EXCEDIDO' };