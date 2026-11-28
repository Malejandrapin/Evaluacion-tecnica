export const ESCENARIOS = [
  'normal',
  'carga',
  'vacio',
  'consolidacion',
  'parametro-invalido',
  'sesion-vencida',
  'sin-permiso',
  'limite',
  'no-disponible',
  'fallo-transitorio',
] as const;

export type Escenario = (typeof ESCENARIOS)[number];

export function esEscenario(valor: unknown): valor is Escenario {
  return typeof valor === 'string' && (ESCENARIOS as readonly string[]).includes(valor);
}
