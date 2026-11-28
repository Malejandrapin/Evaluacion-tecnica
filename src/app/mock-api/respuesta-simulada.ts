/** Respuesta producida por los handlers puros; sin dependencias de Angular. */
export interface RespuestaSimulada {
  readonly estado: number;
  readonly cabeceras: Record<string, string>;
  readonly cuerpo: unknown | null;
  readonly retrasoMs: number;
}
