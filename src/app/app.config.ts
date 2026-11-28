import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { mockApiInterceptor } from './mock-api/proporcionar-mock-api';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { routes } from './app.routes';
import { MovimientosGateway } from './features/movimientos/application/puertos/salida/movimientos.gateway';
import { HttpMovimientosGateway } from './features/movimientos/adaptadores/salida/http/http-movimientos.gateway';
export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(withFetch(), withInterceptors([mockApiInterceptor])),
    { provide: MovimientosGateway, useClass: HttpMovimientosGateway },
  ],
};
