import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Alerta } from '../../../../../../../shared/ui/alerta/alerta';

@Component({
  selector: 'app-estado-vacio',
  imports: [Alerta],
  templateUrl: './estado-vacio.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EstadoVacio {}
