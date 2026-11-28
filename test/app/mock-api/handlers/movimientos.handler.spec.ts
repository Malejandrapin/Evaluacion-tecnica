import { crearMovimiento } from '@testing/fixtures/movimientos.fixture';
import type { Movimiento } from '@app/features/movimientos/domain/movimiento';
import { ESCENARIOS, esEscenario, type Escenario } from '@app/mock-api/escenarios';
import { codificarCursor } from '@app/mock-api/movimientos-repositorio';
import { manejarMovimientos } from '@app/mock-api/handlers/movimientos.handler';

function mov(numero: number, dia: string, extra: Partial<Movimiento> = {}): Movimiento {
  const id = String(numero).padStart(6, '0');
  return crearMovimiento({
    id: `MV-${dia.replaceAll('-', '')}-${id}`,
    fecha: `${dia}T10:00:00-05:00`,
    referencia: `RF-${id}`,
    ...extra,
  });
}

const CONJUNTO: readonly Movimiento[] = [
  mov(1, '2026-11-01'),
  mov(2, '2026-11-02', { descripcion: 'PAGO PROVEEDOR' }),
  mov(3, '2026-11-19'),
  mov(4, '2026-11-19'),
  mov(5, '2026-11-20'),
];

const BASE = { desde: '2026-11-01', hasta: '2026-11-20' };

function llamar(
  query: Record<string, string | undefined> = BASE,
  opciones: {
    readonly cuentaId?: string;
    readonly escenario?: Escenario;
    readonly fallarTransitoriamente?: boolean;
  } = {},
) {
  return manejarMovimientos(
    { cuentaId: opciones.cuentaId ?? 'CC-0001-4471', query },
    CONJUNTO,
    opciones.escenario ?? 'normal',
    opciones.fallarTransitoriamente ?? false,
  );
}

describe('manejarMovimientos', () => {
  describe('validación de parámetros', () => {
    it.each([
      ['rango de más de 31 días', { desde: '2026-11-01', hasta: '2026-12-03' }],
      ['fecha inexistente', { desde: '2026-02-30', hasta: '2026-03-01' }],
      ['desde posterior a hasta', { desde: '2026-11-10', hasta: '2026-11-09' }],
      ['desde ausente', { hasta: '2026-11-09' }],
      ['texto de 2 caracteres', { ...BASE, texto: 'ab' }],
      ['texto de 1 carácter', { ...BASE, texto: 'a' }],
      ['limite 0', { ...BASE, limite: '0' }],
      ['limite 501', { ...BASE, limite: '501' }],
      ['limite no numérico', { ...BASE, limite: '1.5' }],
      ['cursor inválido', { ...BASE, cursor: '!!!' }],
      ['cursor con p=1', { ...BASE, cursor: codificarCursor(1) }],
    ])('%s → 400', (_nombre, query) => {
      const respuesta = llamar(query);
      expect(respuesta.estado).toBe(400);
      expect(respuesta.cuerpo).toEqual({ codigo: 'PARAMETRO_INVALIDO' });
    });

    it('acepta rango de exactamente 31 días', () => {
      expect(llamar({ desde: '2026-11-01', hasta: '2026-12-02' }).estado).toBe(200);
    });

    it.each(['abc', 'ABC'])('texto "%s" → 200', (texto) => {
      expect(llamar({ ...BASE, texto }).estado).toBe(200);
    });

    it.each(['1', '500'])('limite %s → 200', (limite) => {
      expect(llamar({ ...BASE, limite }).estado).toBe(200);
    });

    it('limite omitido usa 100', () => {
      const conjunto = Array.from({ length: 150 }, (_, indice) =>
        mov(indice + 1, '2026-11-05'),
      );
      const respuesta = manejarMovimientos(
        { cuentaId: 'CC-0001-4471', query: BASE },
        conjunto,
        'normal',
      );
      const cuerpo = respuesta.cuerpo as {
        readonly movimientos: readonly unknown[];
        readonly siguienteCursor: string | null;
      };
      expect(cuerpo.movimientos).toHaveLength(100);
      expect(cuerpo.siguienteCursor).toEqual(expect.any(String));
    });

    it('otro cuentaId → 403', () => {
      const respuesta = llamar(BASE, { cuentaId: 'CC-9999-0000' });
      expect(respuesta.estado).toBe(403);
      expect(respuesta.cuerpo).toEqual({ codigo: 'SIN_PERMISO_CUENTA' });
    });
  });

  describe('respuesta 200', () => {
    it('filtra por rango, ordena y reporta total', () => {
      const respuesta = llamar({ desde: '2026-11-19', hasta: '2026-11-20' });
      const cuerpo = respuesta.cuerpo as {
        readonly movimientos: readonly Movimiento[];
        readonly totalAproximado: number;
        readonly siguienteCursor: null;
      };
      expect(cuerpo.movimientos.map((movimiento) => movimiento.id.slice(-6))).toEqual([
        '000005',
        '000004',
        '000003',
      ]);
      expect(cuerpo.totalAproximado).toBe(3);
      expect(cuerpo.siguienteCursor).toBeNull();
    });

    it('no duplica la cabecera de sesión, que añade el enrutador común', () => {
      expect(llamar().cabeceras).toEqual({});
    });
  });

  describe('escenarios propios del endpoint', () => {
    it.each([
      ['sin-permiso', 403, 'SIN_PERMISO_CUENTA'],
      ['no-disponible', 503, 'SERVICIO_NO_DISPONIBLE'],
      ['parametro-invalido', 400, 'PARAMETRO_INVALIDO'],
    ] as const)('%s → %i', (escenario, estado, codigo) => {
      const respuesta = llamar(BASE, { escenario });
      expect(respuesta.estado).toBe(estado);
      expect(respuesta.cuerpo).toEqual({ codigo });
    });

    it('los escenarios de error cortan antes que la validación de cuenta', () => {
      expect(llamar({}, { cuentaId: 'otra', escenario: 'no-disponible' }).estado).toBe(503);
    });
  });

  describe('escenarios de contenido', () => {
    it('vacio devuelve página vacía', () => {
      const respuesta = llamar(BASE, { escenario: 'vacio' });
      expect(respuesta.estado).toBe(200);
      expect(respuesta.cuerpo).toEqual({
        cuentaId: 'CC-0001-4471',
        movimientos: [],
        siguienteCursor: null,
        totalAproximado: 0,
        consolidacionEnCurso: false,
      });
    });

    it('consolidacion excluye el 19 de noviembre y marca consolidacionEnCurso', () => {
      const respuesta = llamar(BASE, { escenario: 'consolidacion' });
      const cuerpo = respuesta.cuerpo as {
        readonly movimientos: readonly Movimiento[];
        readonly consolidacionEnCurso: boolean;
      };
      expect(cuerpo.consolidacionEnCurso).toBe(true);
      expect(cuerpo.movimientos).toHaveLength(3);
      expect(cuerpo.movimientos.some((movimiento) => movimiento.fecha.startsWith('2026-11-19'))).toBe(
        false,
      );
    });

    it('carga retrasa 8000 ms', () => {
      expect(llamar(BASE, { escenario: 'carga' }).retrasoMs).toBe(8000);
      expect(llamar(BASE).retrasoMs).toBe(0);
    });

    it('fallo-transitorio falla solo cuando el enrutador marca el primer intento', () => {
      expect(
        llamar(BASE, { escenario: 'fallo-transitorio', fallarTransitoriamente: true }).estado,
      ).toBe(503);
      expect(
        llamar(BASE, { escenario: 'fallo-transitorio', fallarTransitoriamente: false }).estado,
      ).toBe(200);
    });
  });
});

describe('esEscenario', () => {
  it('acepta los 10 escenarios y rechaza el resto', () => {
    expect(ESCENARIOS.every(esEscenario)).toBe(true);
    expect(ESCENARIOS).toHaveLength(10);
    expect(esEscenario('otro')).toBe(false);
    expect(esEscenario(null)).toBe(false);
  });
});
