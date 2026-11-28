import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'cuentas/CC-0001-4471/movimientos' },
  {
    path: 'cuentas/:cuentaId/movimientos',
    loadComponent: () =>
      import('./features/movimientos/adaptadores/entrada/ui/movimientos.page').then(
        (m) => m.MovimientosPage,
      ),
  },
  {
    path: 'beneficiarios',
    loadChildren: () =>
      import('./features/beneficiarios/adaptadores/entrada/beneficiarios.routes').then(
        (modulo) => modulo.BENEFICIARIOS_ROUTES,
      ),
  },
];
