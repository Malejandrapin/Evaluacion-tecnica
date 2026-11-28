import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { PORTAL_URL } from '../../../../../../../core/config/portal';
import { Alerta } from '../../../../../../../shared/ui/alerta/alerta';
import { DetalleError } from '../../../../../domain/errores-consulta';
import { MENSAJES_ERROR } from '../../mensajes-error';

@Component({
  selector: 'app-panel-error',
  imports: [Alerta],
  templateUrl: './panel-error.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PanelError {
  readonly detalle = input.required<DetalleError>();
  readonly segundosRestantes = input<number>(0);
  readonly reintentar = output<void>();

  protected readonly portalUrl = PORTAL_URL;
  protected readonly mensaje = computed(() => MENSAJES_ERROR[this.detalle().tipo]);
  protected readonly esperando = computed(
    () => this.detalle().tipo === 'LIMITE_EXCEDIDO' && this.segundosRestantes() > 0,
  );
  protected readonly muestraPortal = computed(() => this.detalle().tipo === 'SESION_VENCIDA');
}
