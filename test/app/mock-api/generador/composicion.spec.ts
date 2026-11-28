import { ANCLAS, secuenciasReservadas } from '@app/mock-api/generador/anclas';
import {
  CREDITOS_APLICADOS,
  DEBITOS_APLICADOS,
  MOVIMIENTOS_DIA_15,
  REVERSADOS,
  TOTAL,
  movimientosPorDia,
} from '@app/mock-api/generador/composicion';

describe('composicion', () => {
  it('las constantes suman el total', () => {
    expect(CREDITOS_APLICADOS + DEBITOS_APLICADOS + REVERSADOS).toBe(TOTAL);
  });

  it('movimientosPorDia devuelve 20 valores que suman 50.000', () => {
    const dias = movimientosPorDia();
    expect(dias).toHaveLength(20);
    expect(dias.reduce((a, b) => a + b, 0)).toBe(50000);
  });

  it('el día 15 tiene 4.000 y los otros 19 valen 2.421 o 2.422 y suman 46.000', () => {
    const dias = movimientosPorDia();
    expect(dias[14]).toBe(MOVIMIENTOS_DIA_15);
    const otros = dias.filter((_, i) => i !== 14);
    expect(otros).toHaveLength(19);
    expect(otros.every((n) => n === 2421 || n === 2422)).toBe(true);
    expect(otros.reduce((a, b) => a + b, 0)).toBe(46000);
    expect(dias[19]).toBe(2422);
  });

  it('las anclas están en los días 2 y 15 con los tipos del enunciado', () => {
    expect(ANCLAS).toHaveLength(5);
    expect(ANCLAS.every((a) => a.dia === 2 || a.dia === 15)).toBe(true);
    expect(ANCLAS.filter((a) => a.tipo === 'DEBITO_APLICADO')).toHaveLength(3);
    expect(ANCLAS.filter((a) => a.tipo === 'CREDITO_APLICADO')).toHaveLength(1);
    expect(ANCLAS.filter((a) => a.tipo === 'REVERSADO')).toHaveLength(1);
  });

  it('reserva las secuencias 184–187 el día 2 y 2 el día 15', () => {
    expect([...secuenciasReservadas(2)].sort((a, b) => a - b)).toEqual([184, 185, 186, 187]);
    expect([...secuenciasReservadas(15)]).toEqual([2]);
  });

  it('cada id es coherente con día y secuencia', () => {
    for (const a of ANCLAS) {
      const dia = String(a.dia).padStart(2, '0');
      const sec = String(a.secuencia).padStart(6, '0');
      expect(a.id).toBe(`MV-202611${dia}-${sec}`);
    }
  });
});
