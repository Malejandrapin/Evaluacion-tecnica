import type {
  ErrorCampoDto,
  InscribirBeneficiarioRequestDto,
  TipoCuentaDto,
  TipoDocumentoDto,
} from '../../api-contracts/beneficiarios.dto';
import {
  buscarBeneficiario,
  CLAVE_DINAMICA_SIMULADA,
  guardarRespuestaIdempotente,
  inscribirBeneficiario,
  obtenerRespuestaIdempotente,
  registrarClaveDinamicaIncorrecta,
  reiniciarIntentosClaveDinamica,
  type EstadoSimulacion,
} from '../estado-simulacion';
import type { RespuestaSimulada } from '../respuesta-simulada';
import { aIsoBogota, obtenerCabecera } from './utilidades-handlers';

export { CLAVE_DINAMICA_SIMULADA };

export const BENEFICIARIO_ID_SIMULADO = 'BEN-77120';
export const ACTIVACION_BENEFICIARIO_MS = 30 * 60 * 1000;

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SOLO_DIGITOS_DOCUMENTO = /^\d{5,15}$/;
const SOLO_DIGITOS_CUENTA = /^\d{6,17}$/;
const CUENTA_DEPOSITO_ELECTRONICO = /^3\d{9}$/;
const CLAVE_DINAMICA = /^\d{6}$/;
const NOMBRE_PERMITIDO = /^[\p{L}\p{N} .&-]+$/u;
const CORREO_RAZONABLE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const TIPOS_DOCUMENTO: readonly TipoDocumentoDto[] = ['NIT', 'CC', 'CE', 'PPT'];
const TIPOS_CUENTA: readonly TipoCuentaDto[] = ['AHORROS', 'CORRIENTE', 'DEPOSITO_ELECTRONICO'];

export const CATALOGO_TIPOS_CUENTA: ReadonlyMap<string, readonly TipoCuentaDto[]> = new Map<
  string,
  readonly TipoCuentaDto[]
>([
  ['0101', ['AHORROS', 'CORRIENTE']],
  ['0102', ['AHORROS', 'CORRIENTE']],
  ['0103', ['AHORROS', 'CORRIENTE']],
  ['0104', ['AHORROS', 'CORRIENTE']],
  ['0105', ['AHORROS', 'CORRIENTE']],
  ['0106', ['AHORROS']],
  ['0107', ['AHORROS']],
  ['0108', ['AHORROS']],
  ['0109', ['AHORROS', 'CORRIENTE']],
  ['0110', ['AHORROS', 'CORRIENTE']],
  ['0201', ['DEPOSITO_ELECTRONICO']],
  ['0202', ['DEPOSITO_ELECTRONICO']],
]);

export interface SolicitudBeneficiarios {
  readonly cabeceras: Readonly<Record<string, string | undefined>>;
  readonly cuerpo?: unknown;
}

interface ResultadoValidacion {
  readonly datos: InscribirBeneficiarioRequestDto | null;
  readonly errores: readonly ErrorCampoDto[];
}

function respuesta(
  estado: number,
  cuerpo: unknown,
  cabeceras: Record<string, string> = {},
): RespuestaSimulada {
  return { estado, cabeceras, cuerpo, retrasoMs: 0 };
}

function validacion(errores: readonly ErrorCampoDto[]): RespuestaSimulada {
  return respuesta(400, { codigo: 'VALIDACION', errores });
}

function esRegistro(valor: unknown): valor is Readonly<Record<string, unknown>> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

function esTipoDocumento(valor: unknown): valor is TipoDocumentoDto {
  return typeof valor === 'string' && (TIPOS_DOCUMENTO as readonly string[]).includes(valor);
}

function esTipoCuenta(valor: unknown): valor is TipoCuentaDto {
  return typeof valor === 'string' && (TIPOS_CUENTA as readonly string[]).includes(valor);
}

function longitud(valor: string): number {
  return Array.from(valor).length;
}

/** Valida los ocho campos y acumula un error por cada campo inválido. */
export function validarBeneficiario(cuerpo: unknown): ResultadoValidacion {
  const objeto: Readonly<Record<string, unknown>> = esRegistro(cuerpo) ? cuerpo : {};
  const errores: ErrorCampoDto[] = [];

  const tipoDocumento = esTipoDocumento(objeto['tipoDocumento']) ? objeto['tipoDocumento'] : null;
  if (tipoDocumento === null) {
    errores.push({ campo: 'tipoDocumento', mensaje: 'Debe ser NIT, CC, CE o PPT.' });
  }

  const numeroDocumentoValor = objeto['numeroDocumento'];
  const numeroDocumento =
    typeof numeroDocumentoValor === 'string' && SOLO_DIGITOS_DOCUMENTO.test(numeroDocumentoValor)
      ? numeroDocumentoValor
      : null;
  if (numeroDocumento === null) {
    errores.push({ campo: 'numeroDocumento', mensaje: 'Debe contener entre 5 y 15 dígitos.' });
  }

  const nombreValor = objeto['nombre'];
  const nombre =
    typeof nombreValor === 'string' &&
    longitud(nombreValor) >= 3 &&
    longitud(nombreValor) <= 60 &&
    NOMBRE_PERMITIDO.test(nombreValor) &&
    /[\p{L}\p{N}]/u.test(nombreValor)
      ? nombreValor
      : null;
  if (nombre === null) {
    errores.push({
      campo: 'nombre',
      mensaje: 'Debe tener de 3 a 60 caracteres y usar letras, números, espacios, punto, &, o guion.',
    });
  }

  const codigoBancoValor = objeto['codigoBanco'];
  const codigoBanco =
    typeof codigoBancoValor === 'string' && CATALOGO_TIPOS_CUENTA.has(codigoBancoValor)
      ? codigoBancoValor
      : null;
  if (codigoBanco === null) {
    errores.push({ campo: 'codigoBanco', mensaje: 'Debe corresponder a una entidad del catálogo.' });
  }

  const tipoCuenta = esTipoCuenta(objeto['tipoCuenta']) ? objeto['tipoCuenta'] : null;
  if (tipoCuenta === null) {
    errores.push({
      campo: 'tipoCuenta',
      mensaje: 'Debe ser AHORROS, CORRIENTE o DEPOSITO_ELECTRONICO.',
    });
  } else if (
    codigoBanco !== null &&
    !(CATALOGO_TIPOS_CUENTA.get(codigoBanco) ?? []).includes(tipoCuenta)
  ) {
    errores.push({ campo: 'tipoCuenta', mensaje: 'El tipo de cuenta no está permitido para el banco.' });
  }

  const numeroCuentaValor = objeto['numeroCuenta'];
  const numeroCuentaValida =
    typeof numeroCuentaValor === 'string' &&
    (tipoCuenta === 'DEPOSITO_ELECTRONICO'
      ? CUENTA_DEPOSITO_ELECTRONICO.test(numeroCuentaValor)
      : SOLO_DIGITOS_CUENTA.test(numeroCuentaValor));
  const numeroCuenta = numeroCuentaValida ? (numeroCuentaValor as string) : null;
  if (numeroCuenta === null) {
    errores.push({
      campo: 'numeroCuenta',
      mensaje:
        tipoCuenta === 'DEPOSITO_ELECTRONICO'
          ? 'Debe tener exactamente 10 dígitos y empezar por 3.'
          : 'Debe contener entre 6 y 17 dígitos.',
    });
  }

  const correoValor = objeto['correoNotificacion'];
  const correoNotificacion =
    typeof correoValor === 'string' && CORREO_RAZONABLE.test(correoValor) ? correoValor : null;
  if (correoNotificacion === null) {
    errores.push({ campo: 'correoNotificacion', mensaje: 'Debe ser un correo electrónico válido y sin espacios.' });
  }

  const claveValor = objeto['claveDinamica'];
  const claveDinamica =
    typeof claveValor === 'string' && CLAVE_DINAMICA.test(claveValor) ? claveValor : null;
  if (claveDinamica === null) {
    errores.push({ campo: 'claveDinamica', mensaje: 'Debe contener exactamente 6 dígitos.' });
  }

  if (
    errores.length > 0 ||
    tipoDocumento === null ||
    numeroDocumento === null ||
    nombre === null ||
    codigoBanco === null ||
    tipoCuenta === null ||
    numeroCuenta === null ||
    correoNotificacion === null ||
    claveDinamica === null
  ) {
    return { datos: null, errores };
  }

  return {
    datos: {
      tipoDocumento,
      numeroDocumento,
      nombre,
      codigoBanco,
      tipoCuenta,
      numeroCuenta,
      correoNotificacion,
      claveDinamica,
    },
    errores,
  };
}

function validarClaveIdempotencia(
  cabeceras: Readonly<Record<string, string | undefined>>,
): { readonly clave: string | null; readonly error: RespuestaSimulada | null } {
  const clave = obtenerCabecera(cabeceras, 'Idempotency-Key');
  if (clave === null) {
    return {
      clave: null,
      error: validacion([
        { campo: 'Idempotency-Key', mensaje: 'La cabecera Idempotency-Key es obligatoria.' },
      ]),
    };
  }
  if (!UUID_V4.test(clave)) {
    return {
      clave: null,
      error: validacion([
        { campo: 'Idempotency-Key', mensaje: 'La cabecera Idempotency-Key debe ser un UUID v4.' },
      ]),
    };
  }
  return { clave, error: null };
}

function guardarYDevolver(
  estado: EstadoSimulacion,
  clave: string,
  ahora: Date,
  resultado: RespuestaSimulada,
): RespuestaSimulada {
  guardarRespuestaIdempotente(estado, clave, ahora, resultado);
  return resultado;
}

/** Handler puro de POST /beneficiarios; las políticas comunes se aplican en el enrutador. */
export function manejarBeneficiarios(
  solicitud: SolicitudBeneficiarios,
  estado: EstadoSimulacion,
  ahora: Date,
): RespuestaSimulada {
  if (obtenerCabecera(solicitud.cabeceras, 'X-CSRF-Token') !== estado.csrfToken) {
    return respuesta(403, { codigo: 'CSRF_INVALIDO' });
  }

  const idempotencia = validarClaveIdempotencia(solicitud.cabeceras);
  if (idempotencia.error !== null || idempotencia.clave === null) {
    return idempotencia.error ?? validacion([]);
  }
  const claveIdempotencia = idempotencia.clave;
  const previa = obtenerRespuestaIdempotente(estado, claveIdempotencia, ahora);
  if (previa !== null) return previa;

  const validada = validarBeneficiario(solicitud.cuerpo);
  if (validada.datos === null) {
    return guardarYDevolver(estado, claveIdempotencia, ahora, validacion(validada.errores));
  }

  if (estado.claveDinamicaBloqueada) {
    return guardarYDevolver(
      estado,
      claveIdempotencia,
      ahora,
      respuesta(423, { codigo: 'TOKEN_BLOQUEADO' }),
    );
  }

  if (validada.datos.claveDinamica !== CLAVE_DINAMICA_SIMULADA) {
    const intento = registrarClaveDinamicaIncorrecta(estado);
    const resultado = intento.bloqueada
      ? respuesta(423, { codigo: 'TOKEN_BLOQUEADO' })
      : respuesta(422, {
          codigo: 'CLAVE_DINAMICA_INVALIDA',
          intentosRestantes: intento.intentosRestantes,
        });
    return guardarYDevolver(estado, claveIdempotencia, ahora, resultado);
  }

  reiniciarIntentosClaveDinamica(estado);
  const existente = buscarBeneficiario(
    estado,
    validada.datos.codigoBanco,
    validada.datos.tipoCuenta,
    validada.datos.numeroCuenta,
  );
  if (existente !== null) {
    return guardarYDevolver(
      estado,
      claveIdempotencia,
      ahora,
      respuesta(409, {
        codigo: 'BENEFICIARIO_EXISTENTE',
        beneficiarioId: existente.beneficiarioId,
      }),
    );
  }

  const nuevo = inscribirBeneficiario(
    estado,
    validada.datos.codigoBanco,
    validada.datos.tipoCuenta,
    validada.datos.numeroCuenta,
  );
  return guardarYDevolver(
    estado,
    claveIdempotencia,
    ahora,
    respuesta(201, {
      beneficiarioId: nuevo.beneficiarioId,
      estado: 'PENDIENTE_ACTIVACION',
      activoDesde: aIsoBogota(new Date(ahora.getTime() + ACTIVACION_BENEFICIARIO_MS)),
    }),
  );
}
