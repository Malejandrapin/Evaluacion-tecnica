import type { InscribirBeneficiarioRequestDto } from '@app/api-contracts/beneficiarios.dto';
import { crearMovimiento } from '@testing/fixtures/movimientos.fixture';
import {
  CLAVE_DINAMICA_SIMULADA,
  crearEstadoSimulacion,
  CSRF_TOKEN_INICIAL_SIMULADO,
  type EstadoSimulacion,
} from '@app/mock-api/estado-simulacion';
import { enrutar, requiereConjuntoMovimientos, type SolicitudSimulada } from '@app/mock-api/enrutador';
import type { Escenario } from '@app/mock-api/escenarios';

const AHORA = new Date('2026-11-20T12:00:00.000Z');
const CONJUNTO = [
  crearMovimiento({
    id: 'MV-20261101-000001',
    fecha: '2026-11-01T10:00:00-05:00',
    referencia: 'RF-000001',
  }),
];
const CUERPO_VALIDO: InscribirBeneficiarioRequestDto = {
  tipoDocumento: 'NIT',
  numeroDocumento: '900123456',
  nombre: 'Empresa Uno',
  codigoBanco: '0102',
  tipoCuenta: 'CORRIENTE',
  numeroCuenta: '123456789',
  correoNotificacion: 'tesoreria@empresa.co',
  claveDinamica: CLAVE_DINAMICA_SIMULADA,
};
const UUID = '00000000-0000-4000-8000-000000000001';

function base(solicitud: Partial<SolicitudSimulada>): SolicitudSimulada {
  return { metodo: 'GET', ruta: '/', query: {}, cabeceras: {}, ...solicitud };
}

function movimientos(): SolicitudSimulada {
  return base({
    ruta: '/api/v1/cuentas/CC-0001-4471/movimientos',
    query: { desde: '2026-11-01', hasta: '2026-11-20' },
  });
}

function beneficiarios(
  estado: EstadoSimulacion,
  idempotencia = UUID,
  cuerpo: unknown = CUERPO_VALIDO,
): SolicitudSimulada {
  return base({
    metodo: 'POST',
    ruta: '/api/v1/beneficiarios',
    cabeceras: {
      'X-CSRF-Token': estado.csrfToken,
      'Idempotency-Key': idempotencia,
    },
    cuerpo,
  });
}

function sesion(estado: EstadoSimulacion, token = estado.csrfToken): SolicitudSimulada {
  return base({
    metodo: 'POST',
    ruta: '/api/v1/sesion/renovar',
    cabeceras: { 'X-CSRF-Token': token },
  });
}

function llamar(
  estado: EstadoSimulacion,
  solicitud: SolicitudSimulada,
  ahora = AHORA,
  escenario: Escenario = 'normal',
) {
  return enrutar(solicitud, CONJUNTO, estado, ahora, escenario);
}

describe('enrutar', () => {
  it('reconoce primero la ruta y devuelve 404 aun con sesión vencida o escenarios de error', () => {
    const estado = crearEstadoSimulacion(AHORA);
    const desconocida = base({ ruta: '/api/v1/otra' });
    const despuesDeVencer = new Date(estado.sesionVenceEnMs);
    expect(llamar(estado, desconocida, despuesDeVencer, 'sesion-vencida').estado).toBe(404);
    expect(llamar(estado, base({ ruta: '/otro/cuentas/CC-0001-4471/movimientos' }), AHORA, 'limite').estado).toBe(
      404,
    );
    expect(estado.solicitudesRecientesMs).toHaveLength(0);
  });

  it('devuelve 404 para métodos no soportados en rutas conocidas', () => {
    const estado = crearEstadoSimulacion(AHORA);
    expect(llamar(estado, base({ metodo: 'GET', ruta: '/api/v1/beneficiarios' })).estado).toBe(404);
    expect(
      llamar(
        estado,
        base({ metodo: 'POST', ruta: '/api/v1/cuentas/CC-0001-4471/movimientos' }),
      ).estado,
    ).toBe(404);
  });

  it('solo solicita el conjunto generado para GET movimientos reconocido', () => {
    expect(requiereConjuntoMovimientos(movimientos())).toBe(true);
    const estado = crearEstadoSimulacion(AHORA);
    expect(requiereConjuntoMovimientos(beneficiarios(estado))).toBe(false);
    expect(requiereConjuntoMovimientos(sesion(estado))).toBe(false);
    expect(requiereConjuntoMovimientos(base({ ruta: '/api/v1/otra' }))).toBe(false);
  });

  it('enruta GET movimientos con el cuentaId decodificado de la ruta', () => {
    const estado = crearEstadoSimulacion(AHORA);
    const correcta = llamar(estado, movimientos());
    expect(correcta.estado).toBe(200);
    expect((correcta.cuerpo as { readonly movimientos: readonly unknown[] }).movimientos).toHaveLength(1);

    const otraCuenta = movimientos();
    const respuesta = llamar(
      estado,
      { ...otraCuenta, ruta: '/api/v1/cuentas/CC-9999-0000/movimientos' },
    );
    expect(respuesta.estado).toBe(403);
  });

  it('cada 2xx de los tres endpoints renueva cinco minutos y añade X-Sesion-Vence-En', () => {
    const estado = crearEstadoSimulacion(AHORA);
    const respuestas = [
      llamar(estado, movimientos()),
      llamar(estado, beneficiarios(estado)),
      llamar(estado, sesion(estado)),
    ];
    expect(respuestas.map((respuesta) => respuesta.estado)).toEqual([200, 201, 200]);
    for (const respuesta of respuestas) {
      expect(respuesta.cabeceras['X-Sesion-Vence-En']).toBe(
        '2026-11-20T07:05:00.000-05:00',
      );
    }
    expect(estado.sesionVenceEnMs).toBe(AHORA.getTime() + 5 * 60 * 1000);
    expect((respuestas[2].cuerpo as { readonly venceEn: string }).venceEn).toBe(
      respuestas[2].cabeceras['X-Sesion-Vence-En'],
    );
  });

  it('un replay 201 conserva el cuerpo y renueva la sesión desde el nuevo instante', () => {
    const estado = crearEstadoSimulacion(AHORA);
    const solicitud = beneficiarios(estado);
    const primera = llamar(estado, solicitud);
    const unMinutoDespues = new Date(AHORA.getTime() + 60_000);
    const repetida = llamar(estado, solicitud, unMinutoDespues);
    expect(repetida.estado).toBe(201);
    expect(repetida.cuerpo).toEqual(primera.cuerpo);
    expect(repetida.cabeceras['X-Sesion-Vence-En']).toBe('2026-11-20T07:06:00.000-05:00');
  });

  it.each(['movimientos', 'beneficiarios', 'sesion'] as const)(
    'sesión vencida por reloj devuelve 401 en %s',
    (endpoint) => {
      const estado = crearEstadoSimulacion(AHORA);
      const solicitud =
        endpoint === 'movimientos'
          ? movimientos()
          : endpoint === 'beneficiarios'
            ? beneficiarios(estado)
            : sesion(estado);
      const respuesta = llamar(estado, solicitud, new Date(estado.sesionVenceEnMs));
      expect(respuesta.estado).toBe(401);
      expect(respuesta.cuerpo).toEqual({ codigo: 'SESION_VENCIDA' });
      expect(respuesta.cabeceras).toEqual({});
    },
  );

  it.each(['movimientos', 'beneficiarios', 'sesion'] as const)(
    'escenario sesion-vencida devuelve 401 en %s',
    (endpoint) => {
      const estado = crearEstadoSimulacion(AHORA);
      const solicitud =
        endpoint === 'movimientos'
          ? movimientos()
          : endpoint === 'beneficiarios'
            ? beneficiarios(estado)
            : sesion(estado);
      expect(llamar(estado, solicitud, AHORA, 'sesion-vencida')).toMatchObject({
        estado: 401,
        cuerpo: { codigo: 'SESION_VENCIDA' },
      });
    },
  );

  it('el rate limit es compartido: diez solicitudes mixtas pasan y la undécima recibe 429', () => {
    const estado = crearEstadoSimulacion(AHORA);
    for (let indice = 0; indice < 5; indice += 1) {
      expect(llamar(estado, movimientos()).estado).toBe(200);
    }
    for (let indice = 0; indice < 3; indice += 1) {
      expect(
        llamar(
          estado,
          base({
            metodo: 'POST',
            ruta: '/api/v1/beneficiarios',
            cabeceras: { 'X-CSRF-Token': estado.csrfToken },
            cuerpo: CUERPO_VALIDO,
          }),
        ).estado,
      ).toBe(400);
    }
    for (let indice = 0; indice < 2; indice += 1) {
      expect(llamar(estado, sesion(estado, 'token-incorrecto')).estado).toBe(401);
    }

    const limitada = llamar(estado, movimientos());
    expect(limitada.estado).toBe(429);
    expect(limitada.cuerpo).toEqual({ codigo: 'LIMITE_EXCEDIDO' });
    expect(limitada.cabeceras['Retry-After']).toBe('1');
    expect(Number.isInteger(Number(limitada.cabeceras['Retry-After']))).toBe(true);

    const recuperada = llamar(estado, movimientos(), new Date(AHORA.getTime() + 1000));
    expect(recuperada.estado).toBe(200);
  });

  it.each(['movimientos', 'beneficiarios', 'sesion'] as const)(
    'escenario limite devuelve 429 y Retry-After entero en %s',
    (endpoint) => {
      const estado = crearEstadoSimulacion(AHORA);
      const solicitud =
        endpoint === 'movimientos'
          ? movimientos()
          : endpoint === 'beneficiarios'
            ? beneficiarios(estado)
            : sesion(estado);
      const respuesta = llamar(estado, solicitud, AHORA, 'limite');
      expect(respuesta.estado).toBe(429);
      expect(respuesta.cuerpo).toEqual({ codigo: 'LIMITE_EXCEDIDO' });
      expect(respuesta.cabeceras['Retry-After']).toBe('3');
    },
  );

  it('renovar sesión exige el token vigente y el token anterior deja de funcionar', () => {
    const estado = crearEstadoSimulacion(AHORA);
    expect(llamar(estado, sesion(estado, 'incorrecto')).estado).toBe(401);
    const tokenInicial = estado.csrfToken;
    const primera = llamar(estado, sesion(estado, tokenInicial));
    const tokenRotado = (primera.cuerpo as { readonly csrfToken: string }).csrfToken;
    expect(tokenRotado).not.toBe(tokenInicial);
    expect(llamar(estado, sesion(estado, tokenInicial)).estado).toBe(401);
    expect(llamar(estado, sesion(estado, tokenRotado)).estado).toBe(200);
  });

  it('fallo-transitorio falla la primera solicitud del escenario aunque antes hubiera tráfico normal', () => {
    const estado = crearEstadoSimulacion(AHORA);
    expect(llamar(estado, movimientos(), AHORA, 'normal').estado).toBe(200);
    expect(llamar(estado, movimientos(), AHORA, 'fallo-transitorio').estado).toBe(503);
    expect(llamar(estado, movimientos(), AHORA, 'fallo-transitorio').estado).toBe(200);
  });

  it('mantiene los escenarios de error propios de movimientos', () => {
    const estado = crearEstadoSimulacion(AHORA);
    expect(llamar(estado, movimientos(), AHORA, 'sin-permiso').estado).toBe(403);
    expect(llamar(estado, movimientos(), AHORA, 'parametro-invalido').estado).toBe(400);
    expect(llamar(estado, movimientos(), AHORA, 'no-disponible').estado).toBe(503);
  });

  it('el token inicial del estado coincide con el dato simulado documentado', () => {
    expect(crearEstadoSimulacion(AHORA).csrfToken).toBe(CSRF_TOKEN_INICIAL_SIMULADO);
  });
});
