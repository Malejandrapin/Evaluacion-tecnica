import { DestroyRef, Injectable, Signal, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, catchError, map, of, switchMap, tap } from 'rxjs';
import { CUENTA_ACTIVA_ID } from '../../../../../core/config/cuenta-activa';
import { ConsultaMovimientos } from '../../../application/consulta';
import { ConsultarMovimientos } from '../../../application/consultar-movimientos';
import { DetalleError, ErrorConsultaMovimientos } from '../../../domain/errores-consulta';
import { EstadoConsulta } from './estado-consulta';

const SEGUNDOS_ESPERA_POR_DEFECTO = 5;

type ParcialConsulta = Partial<ConsultaMovimientos> & { cuentaId: string };

/** Provisto a nivel de componente: `providers: [MovimientosStore]`. */
@Injectable()
export class MovimientosStore {
  private readonly consultar = inject(ConsultarMovimientos);
  private readonly destroyRef = inject(DestroyRef);

  private readonly _estado = signal<EstadoConsulta>({ tipo: 'inactivo' });
  private readonly _segundosRestantes = signal(0);
  private readonly consultas$ = new Subject<ParcialConsulta>();
  private ultimaConsulta: ParcialConsulta | null = null;
  private temporizador: ReturnType<typeof setInterval> | null = null;

  readonly estado: Signal<EstadoConsulta> = this._estado.asReadonly();
  readonly segundosRestantes: Signal<number> = this._segundosRestantes.asReadonly();

  constructor() {
    this.consultas$
      .pipe(
        tap(() => {
          this.limpiarTemporizador();
          this._estado.set({ tipo: 'cargando' });
        }),
        switchMap((consulta) =>
          this.consultar.ejecutar(consulta).pipe(
            map((resultado): EstadoConsulta => resultado),
            catchError((e: unknown) => of<EstadoConsulta>({ tipo: 'error', detalle: detalleDe(e) })),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((estado) => {
        this._estado.set(estado);
        if (estado.tipo === 'error' && estado.detalle.tipo === 'LIMITE_EXCEDIDO') {
          this.iniciarTemporizador(estado.detalle.retryAfterSegundos ?? SEGUNDOS_ESPERA_POR_DEFECTO);
        }
      });

    this.destroyRef.onDestroy(() => this.limpiarTemporizador());
  }

  iniciar(cuentaId: string = CUENTA_ACTIVA_ID): void {
    this.lanzar({ cuentaId });
  }

  reintentar(): void {
    this.lanzar(this.ultimaConsulta ?? { cuentaId: CUENTA_ACTIVA_ID });
  }

  private lanzar(consulta: ParcialConsulta): void {
    this.ultimaConsulta = consulta;
    this.consultas$.next(consulta);
  }

  private iniciarTemporizador(segundos: number): void {
    this.limpiarTemporizador();
    const inicial = Math.max(0, Math.ceil(segundos));
    this._segundosRestantes.set(inicial);
    if (inicial === 0) return;
    this.temporizador = setInterval(() => {
      const restante = this._segundosRestantes() - 1;
      this._segundosRestantes.set(Math.max(0, restante));
      if (restante <= 0) this.limpiarTemporizador();
    }, 1000);
  }

  private limpiarTemporizador(): void {
    if (this.temporizador !== null) {
      clearInterval(this.temporizador);
      this.temporizador = null;
    }
    this._segundosRestantes.set(0);
  }
}

function detalleDe(e: unknown): DetalleError {
  return e instanceof ErrorConsultaMovimientos ? e.detalle : { tipo: 'DESCONOCIDO' };
}
