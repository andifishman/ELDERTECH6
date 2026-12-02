import { z } from 'zod';
import { TIPOS_PEDIDO } from './requests.validators';

export const listarQuerySchema = z.object({
  estado: z.enum(['pendiente', 'en_proceso', 'resuelta']).optional(),
  tipo: z.enum(TIPOS_PEDIDO).optional(),
  seccion: z.string().optional(),
  fechaDesde: z.string().optional(),
  fechaHasta: z.string().optional(),
  busqueda: z.string().optional(),
  ordenar: z.enum(['recientes', 'antiguos', 'usuario_asc', 'usuario_desc']).optional(),
});

export const actualizarEstadoSchema = z.object({
  estado: z.enum(['pendiente', 'en_proceso', 'resuelta']),
});

/** Borrado en lote desde el backoffice: hasta 200 solicitudes por vez, sin repetidos. */
export const eliminarVariosSchema = z.object({
  ids: z.array(z.string().uuid()).min(1, 'Elegí al menos una solicitud.').max(200, 'Se pueden eliminar hasta 200 por vez.'),
});
