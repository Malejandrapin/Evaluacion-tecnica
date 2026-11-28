import type { Movimiento } from '@app/features/movimientos/domain/movimiento';
import {
  codificarCursor,
  consultar,
  decodificarCursor,
  obtenerMovimientos,
} from '@app/mock-api/movimientos-repositorio';

function mov(id: string, fecha: string, referencia: string, descripcion: string): Movimiento {
  return {
    id,
    fecha,
    referencia,
    descripcion,
    naturaleza: 'CREDITO',
    valor: '1.00',
    moneda: 'COP',
    estado: 'APLICADO',
    saldoPosterior: '1.00',
  } as unknown as Movimiento;
}

const fixtures: readonly Movimiento[] = [
  mov('a', '2026-11-14T10:00:00-05:00', 'REF-1', 'Pago nómina'),
  mov('b', '2026-11-15T09:00:00-05:00', 'REF-2', 'Transferencia'),
  mov('c', '2026-11-15T09:00:00-05:00', 'ABC-3', 'Compra'),
  mov('d', '2026-11-16T08:00:00-05:00', 'REF-4', 'PAGO proveedor'),
  mov('e', '2026-11-17T08:00:00-05:00', 'REF-5', 'Otro'),
];

const base = { desde: '2026-11-01', hasta: '2026-11-30', texto: null, cursor: null, limite: 100 };

describe('consultar', () => {
  it('incluye ambos extremos del rango', () => {
    const r = consultar(fixtures, { ...base, desde: '2026-11-15', hasta: '2026-11-16' });
    expect(r.movimientos.map((m) => m.id)).toEqual(['d', 'c', 'b']);
    expect(r.total).toBe(3);
  });

  it('filtra texto sin distinguir mayúsculas en referencia y descripción', () => {
    expect(consultar(fixtures, { ...base, texto: 'abc' }).movimientos.map((m) => m.id)).toEqual(['c']);
    expect(consultar(fixtures, { ...base, texto: 'pago' }).movimientos.map((m) => m.id)).toEqual(['d', 'a']);
  });

  it('ordena por fecha desc e id desc', () => {
    expect(consultar(fixtures, base).movimientos.map((m) => m.id)).toEqual(['e', 'd', 'c', 'b', 'a']);
  });

  it('pagina con siguienteCursor y termina en null', () => {
    const p1 = consultar(fixtures, { ...base, limite: 2 });
    expect(p1.movimientos.map((m) => m.id)).toEqual(['e', 'd']);
    expect(p1.siguienteCursor).not.toBeNull();
    const p2 = consultar(fixtures, { ...base, limite: 2, cursor: p1.siguienteCursor });
    expect(p2.movimientos.map((m) => m.id)).toEqual(['c', 'b']);
    const p3 = consultar(fixtures, { ...base, limite: 2, cursor: p2.siguienteCursor });
    expect(p3.movimientos.map((m) => m.id)).toEqual(['a']);
    expect(p3.siguienteCursor).toBeNull();
  });
});

describe('cursor', () => {
  it('codifica {"p":2} en base64url sin relleno', () => {
    expect(codificarCursor(2)).toBe('eyJwIjoyfQ');
  });

  it('ida y vuelta', () => {
    expect(decodificarCursor(codificarCursor(7))).toBe(7);
  });

  it('devuelve null con cursor inválido', () => {
    expect(decodificarCursor('basura')).toBeNull();
  });
});

describe('obtenerMovimientos (generador real)', () => {
  let primera: readonly Movimiento[];

  beforeAll(async () => {
    primera = await obtenerMovimientos();
  }, 60000);

  it('devuelve 50.000 movimientos y memoriza el resultado', async () => {
    expect(primera.length).toBe(50000);
    expect(await obtenerMovimientos()).toBe(primera);
  });
});
