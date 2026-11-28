import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Alerta } from '../../../../../../../shared/ui/alerta/alerta';

@Component({
  selector: 'app-aviso-consolidacion',
  imports: [Alerta],
  templateUrl: './aviso-consolidacion.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AvisoConsolidacion {}
