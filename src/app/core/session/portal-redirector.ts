import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { PORTAL_URL } from '../config/portal';

@Injectable({ providedIn: 'root' })
export class PortalRedirector {
  private readonly documento = inject(DOCUMENT);

  irAlPortal(): void {
    this.documento.defaultView?.location.assign(PORTAL_URL);
  }
}
