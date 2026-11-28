import { Routes } from '@angular/router';
import { BeneficiariosGateway } from '../../application/puertos/salida/beneficiarios.gateway';
import { InscribirBeneficiario } from '../../application/inscribir-beneficiario';
import { HttpBeneficiariosGateway } from '../salida/http/http-beneficiarios.gateway';

export const BENEFICIARIOS_ROUTES: Routes = [
  {
    path: 'nuevo',
    providers: [
      InscribirBeneficiario,
      { provide: BeneficiariosGateway, useClass: HttpBeneficiariosGateway },
    ],
    loadComponent: () => import('./ui/inscripcion.page').then((modulo) => modulo.InscripcionPage),
  },
];
