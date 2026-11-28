export type TipoDocumento = 'NIT' | 'CC' | 'CE' | 'PPT';
export type TipoCuenta = 'AHORROS' | 'CORRIENTE' | 'DEPOSITO_ELECTRONICO';

export interface DatosBeneficiario {
  readonly tipoDocumento: TipoDocumento;
  readonly numeroDocumento: string;
  readonly nombre: string;
  readonly codigoBanco: string;
  readonly tipoCuenta: TipoCuenta;
  readonly numeroCuenta: string;
  readonly correoNotificacion: string;
  readonly claveDinamica: string;
}

export interface InscripcionExitosa {
  readonly beneficiarioId: string;
  readonly estado: 'PENDIENTE_ACTIVACION';
  readonly activoDesde: string;
}
