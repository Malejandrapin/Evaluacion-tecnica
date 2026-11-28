import type { DatosBeneficiario } from '../features/beneficiarios/domain/beneficiario';

export type TipoDocumentoDto = DatosBeneficiario['tipoDocumento'];
export type TipoCuentaDto = DatosBeneficiario['tipoCuenta'];

export type InscribirBeneficiarioRequestDto = DatosBeneficiario;

export interface BeneficiarioInscritoDto {
  beneficiarioId: string;
  estado: 'PENDIENTE_ACTIVACION';
  activoDesde: string;
}

export type RenovarSesionRequestDto = Record<string, never>;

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
