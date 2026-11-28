import type { InscribirBeneficiarioRequestDto } from '@app/api-contracts/beneficiarios.dto';
import {
  BENEFICIARIO_EXISTENTE_SIMULADO,
  crearEstadoSimulacion,
  CSRF_TOKEN_INICIAL_SIMULADO,
  VIGENCIA_IDEMPOTENCIA_MS,
  type EstadoSimulacion,
} from '@app/mock-api/estado-simulacion';
import {
  BENEFICIARIO_ID_SIMULADO,
  CATALOGO_TIPOS_CUENTA,
  CLAVE_DINAMICA_SIMULADA,
  manejarBeneficiarios,
  validarBeneficiario,
} from '@app/mock-api/handlers/beneficiarios.handler';

const AHORA = new Date('2026-11-20T20:00:00.000Z');
const CUERPO_VALIDO: InscribirBeneficiarioRequestDto = {
  tipoDocumento: 'NIT',
  numeroDocumento: '900123456',
  nombre: 'Óptica 3 & Cía.',
  codigoBanco: '0102',
  tipoCuenta: 'CORRIENTE',
  numeroCuenta: '123456789',
  correoNotificacion: 'tesoreria@empresa.co',
  claveDinamica: CLAVE_DINAMICA_SIMULADA,
};

function uuid(numero: number): string {
  return `00000000-0000-4000-8000-${String(numero).padStart(12, '0')}`;
}

function cuerpoCon(cambios: Readonly<Record<string, unknown>>): Readonly<Record<string, unknown>> {
  return { ...CUERPO_VALIDO, ...cambios };
}

function llamar(
  estado: EstadoSimulacion,
  opciones: {
    readonly cuerpo?: unknown;
    readonly idempotencia?: string | null;
    readonly csrf?: string | null;
    readonly ahora?: Date;
  } = {},
) {
  const cabeceras: Record<string, string | undefined> = {};
  const csrf = opciones.csrf === undefined ? estado.csrfToken : opciones.csrf;
  const idempotencia = opciones.idempotencia === undefined ? uuid(1) : opciones.idempotencia;
  if (csrf !== null) cabeceras['X-CSRF-Token'] = csrf;
  if (idempotencia !== null) cabeceras['Idempotency-Key'] = idempotencia;
  return manejarBeneficiarios(
    { cabeceras, cuerpo: opciones.cuerpo === undefined ? CUERPO_VALIDO : opciones.cuerpo },
    estado,
    opciones.ahora ?? AHORA,
  );
}

function erroresDe(cuerpo: unknown): readonly { readonly campo: string; readonly mensaje: string }[] {
  return (cuerpo as { readonly errores: readonly { readonly campo: string; readonly mensaje: string }[] })
    .errores;
}

describe('manejarBeneficiarios', () => {
  it('crea el primer beneficiario con BEN-77120 y activación a 30 minutos en -05:00', () => {
    const estado = crearEstadoSimulacion(AHORA);
    const respuesta = llamar(estado);
    expect(respuesta.estado).toBe(201);
    expect(respuesta.cuerpo).toEqual({
      beneficiarioId: BENEFICIARIO_ID_SIMULADO,
      estado: 'PENDIENTE_ACTIVACION',
      activoDesde: '2026-11-20T15:30:00.000-05:00',
    });
    expect(respuesta.cabeceras).toEqual({});
    expect(estado.beneficiarios.size).toBe(2);
  });

  it('asigna IDs únicos y deterministas a altas posteriores', () => {
    const estado = crearEstadoSimulacion(AHORA);
    expect(llamar(estado, { idempotencia: uuid(1) }).cuerpo).toMatchObject({
      beneficiarioId: 'BEN-77120',
    });
    expect(
      llamar(estado, {
        idempotencia: uuid(2),
        cuerpo: cuerpoCon({ numeroCuenta: '123456790' }),
      }).cuerpo,
    ).toMatchObject({ beneficiarioId: 'BEN-77121' });
  });

  it.each([
    ['ausente', null],
    ['incorrecto', 'otro-token'],
    ['con espacios', ` ${CSRF_TOKEN_INICIAL_SIMULADO}`],
  ])('CSRF %s responde 403 y no registra idempotencia', (_caso, csrf) => {
    const estado = crearEstadoSimulacion(AHORA);
    const respuesta = llamar(estado, { csrf });
    expect(respuesta.estado).toBe(403);
    expect(respuesta.cuerpo).toEqual({ codigo: 'CSRF_INVALIDO' });
    expect(estado.idempotencia.size).toBe(0);
  });

  it.each([
    ['ausente', null],
    ['texto libre', 'k-1'],
    ['UUID v1', '00000000-0000-1000-8000-000000000001'],
    ['UUID v4 con variante inválida', '00000000-0000-4000-7000-000000000001'],
  ])('Idempotency-Key %s responde 400 VALIDACION y no se almacena', (_caso, idempotencia) => {
    const estado = crearEstadoSimulacion(AHORA);
    const respuesta = llamar(estado, { idempotencia });
    expect(respuesta.estado).toBe(400);
    expect(respuesta.cuerpo).toMatchObject({ codigo: 'VALIDACION' });
    expect(erroresDe(respuesta.cuerpo)[0].campo).toBe('Idempotency-Key');
    expect(estado.idempotencia.size).toBe(0);
  });

  it('un cuerpo ausente acumula errores para los ocho campos', () => {
    const estado = crearEstadoSimulacion(AHORA);
    const respuesta = manejarBeneficiarios(
      {
        cabeceras: {
          'X-CSRF-Token': estado.csrfToken,
          'Idempotency-Key': uuid(1),
        },
      },
      estado,
      AHORA,
    );
    expect(respuesta.estado).toBe(400);
    expect(erroresDe(respuesta.cuerpo).map((error) => error.campo)).toEqual([
      'tipoDocumento',
      'numeroDocumento',
      'nombre',
      'codigoBanco',
      'tipoCuenta',
      'numeroCuenta',
      'correoNotificacion',
      'claveDinamica',
    ]);
  });

  it.each([
    ['tipo de documento', { tipoDocumento: 'PAS' }, 'tipoDocumento'],
    ['documento corto', { numeroDocumento: '1234' }, 'numeroDocumento'],
    ['documento no numérico', { numeroDocumento: '1234A' }, 'numeroDocumento'],
    ['documento largo', { numeroDocumento: '1'.repeat(16) }, 'numeroDocumento'],
    ['nombre corto', { nombre: 'AB' }, 'nombre'],
    ['nombre sin letras ni números', { nombre: '   ' }, 'nombre'],
    ['nombre con carácter no permitido', { nombre: 'Empresa / Uno' }, 'nombre'],
    ['nombre largo', { nombre: 'Á'.repeat(61) }, 'nombre'],
    ['banco fuera del catálogo', { codigoBanco: '9999' }, 'codigoBanco'],
    ['tipo de cuenta desconocido', { tipoCuenta: 'NOMINA' }, 'tipoCuenta'],
    [
      'tipo de cuenta no permitido por el banco',
      { codigoBanco: '0106', tipoCuenta: 'CORRIENTE' },
      'tipoCuenta',
    ],
    ['cuenta corta', { numeroCuenta: '12345' }, 'numeroCuenta'],
    ['cuenta larga', { numeroCuenta: '1'.repeat(18) }, 'numeroCuenta'],
    ['cuenta no numérica', { numeroCuenta: '12345A' }, 'numeroCuenta'],
    [
      'depósito electrónico con longitud distinta de diez',
      { codigoBanco: '0201', tipoCuenta: 'DEPOSITO_ELECTRONICO', numeroCuenta: '312345678' },
      'numeroCuenta',
    ],
    [
      'depósito electrónico que no empieza en 3',
      { codigoBanco: '0202', tipoCuenta: 'DEPOSITO_ELECTRONICO', numeroCuenta: '4123456789' },
      'numeroCuenta',
    ],
    ['correo sin arroba', { correoNotificacion: 'tesoreria.empresa.co' }, 'correoNotificacion'],
    ['correo con espacios', { correoNotificacion: 'tesoreria @empresa.co' }, 'correoNotificacion'],
    ['clave de cinco dígitos', { claveDinamica: '12345' }, 'claveDinamica'],
    ['clave no numérica', { claveDinamica: '12345A' }, 'claveDinamica'],
  ])('%s produce un error del campo %s', (_caso, cambios, campo) => {
    const estado = crearEstadoSimulacion(AHORA);
    const respuesta = llamar(estado, { cuerpo: cuerpoCon(cambios) });
    expect(respuesta.estado).toBe(400);
    expect(erroresDe(respuesta.cuerpo).map((error) => error.campo)).toContain(campo);
  });

  it('acepta límites, Unicode, todos los bancos y sus tipos de cuenta permitidos', () => {
    for (const [codigoBanco, tipos] of CATALOGO_TIPOS_CUENTA) {
      for (const tipoCuenta of tipos) {
        const resultado = validarBeneficiario({
          ...CUERPO_VALIDO,
          tipoDocumento: 'PPT',
          numeroDocumento: '12345',
          nombre: 'Ñ3-',
          codigoBanco,
          tipoCuenta,
          numeroCuenta: tipoCuenta === 'DEPOSITO_ELECTRONICO' ? '3123456789' : '123456',
        });
        expect(resultado.errores, `${codigoBanco}/${tipoCuenta}`).toEqual([]);
        expect(resultado.datos).not.toBeNull();
      }
    }

    expect(
      validarBeneficiario({
        ...CUERPO_VALIDO,
        numeroDocumento: '1'.repeat(15),
        nombre: 'Á'.repeat(60),
        numeroCuenta: '1'.repeat(17),
      }).errores,
    ).toEqual([]);
  });

  it('ignora propiedades adicionales y reconoce cabeceras sin distinguir mayúsculas', () => {
    const estado = crearEstadoSimulacion(AHORA);
    const respuesta = manejarBeneficiarios(
      {
        cabeceras: {
          'x-csrf-token': estado.csrfToken,
          'idempotency-key': uuid(1),
        },
        cuerpo: { ...CUERPO_VALIDO, datoAdicional: 'ignorado' },
      },
      estado,
      AHORA,
    );
    expect(respuesta.estado).toBe(201);
  });

  it('reproduce un 400 almacenado aunque el cuerpo posterior sea válido', () => {
    const estado = crearEstadoSimulacion(AHORA);
    const primero = llamar(estado, { cuerpo: cuerpoCon({ nombre: 'X' }) });
    const repetido = llamar(estado, { cuerpo: CUERPO_VALIDO });
    expect(primero.estado).toBe(400);
    expect(repetido).toEqual(primero);
    expect(estado.beneficiarios.size).toBe(1);
  });

  it('primer y segundo fallo de clave devuelven 422; el tercero y posteriores, 423', () => {
    const estado = crearEstadoSimulacion(AHORA);
    const cuerpoIncorrecto = cuerpoCon({ claveDinamica: '000000' });
    expect(llamar(estado, { idempotencia: uuid(1), cuerpo: cuerpoIncorrecto }).cuerpo).toEqual({
      codigo: 'CLAVE_DINAMICA_INVALIDA',
      intentosRestantes: 2,
    });
    expect(llamar(estado, { idempotencia: uuid(2), cuerpo: cuerpoIncorrecto }).cuerpo).toEqual({
      codigo: 'CLAVE_DINAMICA_INVALIDA',
      intentosRestantes: 1,
    });
    expect(llamar(estado, { idempotencia: uuid(3), cuerpo: cuerpoIncorrecto })).toMatchObject({
      estado: 423,
      cuerpo: { codigo: 'TOKEN_BLOQUEADO' },
    });
    expect(llamar(estado, { idempotencia: uuid(4), cuerpo: CUERPO_VALIDO })).toMatchObject({
      estado: 423,
      cuerpo: { codigo: 'TOKEN_BLOQUEADO' },
    });
  });

  it('repetir la clave idempotente de un 422 no consume otro intento', () => {
    const estado = crearEstadoSimulacion(AHORA);
    const cuerpoIncorrecto = cuerpoCon({ claveDinamica: '000000' });
    const primero = llamar(estado, { idempotencia: uuid(1), cuerpo: cuerpoIncorrecto });
    const repetido = llamar(estado, { idempotencia: uuid(1), cuerpo: cuerpoIncorrecto });
    expect(repetido).toEqual(primero);
    expect(estado.intentosClaveDinamica).toBe(1);
    expect(llamar(estado, { idempotencia: uuid(2), cuerpo: cuerpoIncorrecto }).cuerpo).toEqual({
      codigo: 'CLAVE_DINAMICA_INVALIDA',
      intentosRestantes: 1,
    });
  });

  it('un 201 se reproduce durante 24 h sin otra inscripción ni otro activoDesde', () => {
    const estado = crearEstadoSimulacion(AHORA);
    const primero = llamar(estado);
    const repetido = llamar(estado, {
      cuerpo: cuerpoCon({ numeroCuenta: '999999999' }),
      ahora: new Date(AHORA.getTime() + VIGENCIA_IDEMPOTENCIA_MS - 1),
    });
    expect(repetido).toEqual(primero);
    expect(estado.beneficiarios.size).toBe(2);
  });

  it('al expirar 24 h procesa de nuevo la clave y consume un nuevo intento', () => {
    const estado = crearEstadoSimulacion(AHORA);
    const cuerpoIncorrecto = cuerpoCon({ claveDinamica: '000000' });
    expect(llamar(estado, { cuerpo: cuerpoIncorrecto }).cuerpo).toMatchObject({
      intentosRestantes: 2,
    });
    expect(
      llamar(estado, {
        cuerpo: cuerpoIncorrecto,
        ahora: new Date(AHORA.getTime() + VIGENCIA_IDEMPOTENCIA_MS),
      }).cuerpo,
    ).toMatchObject({ intentosRestantes: 1 });
    expect(estado.intentosClaveDinamica).toBe(2);
  });

  it('detecta el beneficiario sembrado y devuelve su ID BEN-70311', () => {
    const estado = crearEstadoSimulacion(AHORA);
    const respuesta = llamar(estado, {
      cuerpo: cuerpoCon({
        codigoBanco: BENEFICIARIO_EXISTENTE_SIMULADO.codigoBanco,
        tipoCuenta: BENEFICIARIO_EXISTENTE_SIMULADO.tipoCuenta,
        numeroCuenta: BENEFICIARIO_EXISTENTE_SIMULADO.numeroCuenta,
      }),
    });
    expect(respuesta.estado).toBe(409);
    expect(respuesta.cuerpo).toEqual({
      codigo: 'BENEFICIARIO_EXISTENTE',
      beneficiarioId: 'BEN-70311',
    });
  });

  it('otra clave para una cuenta recién inscrita devuelve 409 con el ID almacenado', () => {
    const estado = crearEstadoSimulacion(AHORA);
    expect(llamar(estado, { idempotencia: uuid(1) }).estado).toBe(201);
    const duplicado = llamar(estado, { idempotencia: uuid(2) });
    expect(duplicado.estado).toBe(409);
    expect(duplicado.cuerpo).toEqual({
      codigo: 'BENEFICIARIO_EXISTENTE',
      beneficiarioId: 'BEN-77120',
    });
  });

  it('un CSRF incorrecto no puede recuperar una respuesta idempotente previa', () => {
    const estado = crearEstadoSimulacion(AHORA);
    expect(llamar(estado).estado).toBe(201);
    expect(llamar(estado, { csrf: 'token-anterior' })).toMatchObject({
      estado: 403,
      cuerpo: { codigo: 'CSRF_INVALIDO' },
    });
  });
});
