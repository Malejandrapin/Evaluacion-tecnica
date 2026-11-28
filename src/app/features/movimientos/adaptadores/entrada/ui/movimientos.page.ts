import { ChangeDetectionStrategy, Component, OnInit, inject, input } from '@angular/core';
import { CUENTA_ACTIVA_ID } from '../../../../../core/config/cuenta-activa';
import { AvisoConsolidacion } from './components/aviso-consolidacion/aviso-consolidacion';
import { CabeceraCuenta } from './components/cabecera-cuenta/cabecera-cuenta';
import { EstadoCarga } from './components/estado-carga/estado-carga';
import { EstadoVacio } from './components/estado-vacio/estado-vacio';
import { PanelError } from './components/panel-error/panel-error';
import { TablaMovimientos } from './components/tabla-movimientos/tabla-movimientos';
import { MovimientosStore } from './movimientos.store';

/** Rango consultado por defecto (coincide con los valores por defecto de la consulta). */
export const RANGO_CONSULTADO = 'Del 1 al 20 de noviembre de 2026';

@Component({
  selector: 'app-movimientos-page',
  imports: [
    CabeceraCuenta,
    EstadoCarga,
    EstadoVacio,
    PanelError,
    AvisoConsolidacion,
    TablaMovimientos,
  ],
  providers: [MovimientosStore],
  templateUrl: './movimientos.page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MovimientosPage implements OnInit {
  /** Parámetro de ruta `:cuentaId` (vía `withComponentInputBinding`). */
  readonly cuentaId = input<string | undefined>(undefined);

  protected readonly store = inject(MovimientosStore);
  protected readonly rango = RANGO_CONSULTADO;

  ngOnInit(): void {
    this.store.iniciar(this.cuentaId() || CUENTA_ACTIVA_ID);
  }

  protected alCambiarBusqueda(evento: Event): void {
    const elemento = evento.target;
    if (elemento instanceof HTMLInputElement) this.store.buscar(elemento.value);
  }
}
