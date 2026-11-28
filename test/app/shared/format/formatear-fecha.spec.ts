import { describe, expect, it } from 'vitest';
import { formatearFecha } from '@app/shared/format/formatear-fecha';

describe('formatearFecha', () => {
  it('muestra día, mes, año y hora en America/Bogota', () => {
    const texto = formatearFecha('2026-11-02T16:05:11-05:00');
    const partes = new Intl.DateTimeFormat('es-CO', {
      timeZone: 'America/Bogota',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).formatToParts(new Date('2026-11-02T16:05:11-05:00'));
    const valor = (tipo: string) => partes.find((p) => p.type === tipo)?.value;

    expect(valor('day')).toBe('2');
    expect(valor('month')?.toLowerCase()).toContain('nov');
    expect(valor('year')).toBe('2026');
    expect(valor('hour')).toBe('4');
    expect(valor('minute')).toBe('05');
    expect(texto).toContain('2026');
    expect(texto).toContain('4:05');
  });

  it('convierte desde UTC a hora de Bogotá', () => {
    expect(formatearFecha('2026-11-02T21:05:11Z')).toContain('4:05');
  });
});
