import { DetalleError } from '../../../domain/errores-consulta';

export interface MensajeError {
  readonly titulo: string;
  readonly explicacion: string;
  readonly accion: string;
  readonly permiteReintento: boolean;
}

const DATOS_NO_MOSTRADOS = 'Los datos anteriores no se muestran.';

export const MENSAJES_ERROR: Record<DetalleError['tipo'], MensajeError> = {
  PARAMETRO_INVALIDO: {
    titulo: 'Rango de consulta no válido',
    explicacion: `No pudimos consultar los movimientos con el rango indicado. ${DATOS_NO_MOSTRADOS}`,
    accion: 'Revise el rango de fechas e intente de nuevo.',
    permiteReintento: false,
  },
  SESION_VENCIDA: {
    titulo: 'Su sesión venció',
    explicacion: `Su sesión venció. ${DATOS_NO_MOSTRADOS}`,
    accion: 'Vuelva al portal del banco para autenticarse de nuevo.',
    permiteReintento: false,
  },
  SIN_PERMISO_CUENTA: {
    titulo: 'Sin permiso para esta cuenta',
    explicacion: `No tiene permiso para consultar esta cuenta. ${DATOS_NO_MOSTRADOS}`,
    accion: 'Contacte al administrador de su empresa para solicitar el acceso.',
    permiteReintento: false,
  },
  LIMITE_EXCEDIDO: {
    titulo: 'Demasiadas consultas',
    explicacion: `Realizó demasiadas consultas en poco tiempo. ${DATOS_NO_MOSTRADOS}`,
    accion: 'Espere unos segundos y vuelva a intentarlo.',
    permiteReintento: true,
  },
  SERVICIO_NO_DISPONIBLE: {
    titulo: 'Servicio no disponible',
    explicacion: `El servicio no está disponible en este momento. ${DATOS_NO_MOSTRADOS}`,
    accion: 'Intente de nuevo en unos minutos.',
    permiteReintento: true,
  },
  RED: {
    titulo: 'Sin conexión',
    explicacion: `No pudimos comunicarnos con el servicio. ${DATOS_NO_MOSTRADOS}`,
    accion: 'Revise su conexión a internet e intente de nuevo.',
    permiteReintento: true,
  },
  RESPUESTA_INVALIDA: {
    titulo: 'Respuesta no válida',
    explicacion: `Recibimos una respuesta que no pudimos interpretar. ${DATOS_NO_MOSTRADOS}`,
    accion: 'Intente de nuevo. Si el problema continúa, contacte al soporte.',
    permiteReintento: true,
  },
  DESCONOCIDO: {
    titulo: 'No pudimos completar la consulta',
    explicacion: `Ocurrió un problema inesperado. ${DATOS_NO_MOSTRADOS}`,
    accion: 'Intente de nuevo. Si el problema continúa, contacte al soporte.',
    permiteReintento: true,
  },
};
