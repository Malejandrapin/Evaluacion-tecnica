import { crearMovimiento } from '../../../testing/fixtures/movimientos.fixture';
import type { Movimiento } from '../../features/movimientos/domain/movimiento';
import { ESCENARIOS, esEscenario, type Escenario } from '../escenarios';
import { codificarCursor } from '../movimientos-repositorio';
import { manejarMovimientos } from './movimientos.handler';

const RELOJ = () => new Date('2026-11-20T12:00:00.000Z');

function mov(n: number, dia: string, extra: Partial<Movimiento> = {}): Movimiento {
  const id = String(n).padStart(6, '0');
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
  opciones: { cuentaId?: string; escenario?: Escenario; intento?: number } = {},
) {
  return manejarMovimientos(
    { cuentaId: opciones.cuentaId ?? 'CC-0001-4471', query },
    CONJUNTO,
    RELOJ,
    opciones.escenario ?? 'normal',
    opciones.intento ?? 1,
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
      const r = llamar(query);
      expect(r.estado).toBe(400);
      expect(r.cuerpo).toEqual({ codigo: 'PARAMETRO_INVALIDO' });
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
      const conjunto = Array.from({ length: 150 }, (_, i) => mov(i + 1, '2026-11-05'));
      const r = manejarMovimientos({ cuentaId: 'CC-0001-4471', query: BASE }, conjunto, RELOJ, 'normal', 1);
      const cuerpo = r.cuerpo as { movimientos: unknown[]; siguienteCursor: string | null };
      expect(cuerpo.movimientos).toHaveLength(100);
      expect(cuerpo.siguienteCursor).toEqual(expect.any(String));
    });

    it('otro cuentaId → 403', () => {
      const r = llamar(BASE, { cuentaId: 'CC-9999-0000' });
      expect(r.estado).toBe(403);
      expect(r.cuerpo).toEqual({ codigo: 'SIN_PERMISO_CUENTA' });
    });
  });

  describe('respuesta 200', () => {
    it('filtra por rango, ordena y reporta total', () => {
      const r = llamar({ desde: '2026-11-19', hasta: '2026-11-20' });
      const c = r.cuerpo as { movimientos: Movimiento[]; totalAproximado: number; siguienteCursor: null };
      expect(c.movimientos.map((m) => m.id.slice(-6))).toEqual(['000005', '000004', '000003']);
      expect(c.totalAproximado).toBe(3);
      expect(c.siguienteCursor).toBeNull();
    });

    it('incluye X-Sesion-Vence-En = reloj + 5 min en ISO 8601', () => {
      expect(llamar().cabeceras['X-Sesion-Vence-En']).toBe('2026-11-20T12:05:00.000Z');
    });
  });

  describe('escenarios de error', () => {
    it.each([
      ['sesion-vencida', 401, 'SESION_VENCIDA'],
      ['sin-permiso', 403, 'SIN_PERMISO_CUENTA'],
      ['no-disponible', 503, 'SERVICIO_NO_DISPONIBLE'],
      ['limite', 429, 'LIMITE_EXCEDIDO'],
      ['parametro-invalido', 400, 'PARAMETRO_INVALIDO'],
    ] as const)('%s → %i', (escenario, estado, codigo) => {
      const r = llamar(BASE, { escenario });
      expect(r.estado).toBe(estado);
      expect(r.cuerpo).toEqual({ codigo });
    });

    it('limite incluye Retry-After: 3', () => {
      expect(llamar(BASE, { escenario: 'limite' }).cabeceras['Retry-After']).toBe('3');
    });

    it('los escenarios de error cortan antes que la validación de cuenta', () => {
      expect(llamar({}, { cuentaId: 'otra', escenario: 'sesion-vencida' }).estado).toBe(401);
    });
  });

  describe('escenarios de contenido', () => {
    it('vacio devuelve página vacía', () => {
      const r = llamar(BASE, { escenario: 'vacio' });
      expect(r.estado).toBe(200);
      expect(r.cuerpo).toEqual({
        cuentaId: 'CC-0001-4471',
        movimientos: [],
        siguienteCursor: null,
        totalAproximado: 0,
        consolidacionEnCurso: false,
      });
    });

    it('consolidacion excluye el 19 de noviembre y marca consolidacionEnCurso', () => {
      const r = llamar(BASE, { escenario: 'consolidacion' });
      const c = r.cuerpo as { movimientos: Movimiento[]; consolidacionEnCurso: boolean };
      expect(c.consolidacionEnCurso).toBe(true);
      expect(c.movimientos).toHaveLength(3);
      expect(c.movimientos.some((m) => m.fecha.startsWith('2026-11-19'))).toBe(false);
    });

    it('carga retrasa 8000 ms', () => {
      expect(llamar(BASE, { escenario: 'carga' }).retrasoMs).toBe(8000);
      expect(llamar(BASE).retrasoMs).toBe(0);
    });

    it('fallo-transitorio: intento 1 → 503, intento 2 → 200', () => {
      expect(llamar(BASE, { escenario: 'fallo-transitorio', intento: 1 }).estado).toBe(503);
      expect(llamar(BASE, { escenario: 'fallo-transitorio', intento: 2 }).estado).toBe(200);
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
