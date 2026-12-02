import { getSupabaseAdmin } from './supabaseAdmin';
import { withRepoLogging } from '../logging/repoLogger';

export interface DeviceToken {
  id: string;
  perfil_usuario_id: string;
  residente_id: string | null;
  organizacion_id: string | null;
  expo_push_token: string;
  plataforma: 'ios' | 'android' | 'web';
  dispositivo: string | null;
  activo: boolean;
  last_seen_at: string;
}

export interface RegistrarTokenInput {
  perfilUsuarioId: string;
  residenteId: string | null;
  organizacionId: string | null;
  expoPushToken: string;
  plataforma: 'ios' | 'android' | 'web';
  dispositivo: string | null;
}

/** Upsert por `expo_push_token` (único) — si el residente reinstala o cambia de cuenta en el mismo aparato, se reasigna. */
export const registrarToken = withRepoLogging('deviceTokensRepository', 'registrarToken', async (input: RegistrarTokenInput): Promise<void> => {
  const { error } = await getSupabaseAdmin()
    .from('device_tokens')
    .upsert(
      {
        perfil_usuario_id: input.perfilUsuarioId,
        residente_id: input.residenteId,
        organizacion_id: input.organizacionId,
        expo_push_token: input.expoPushToken,
        plataforma: input.plataforma,
        dispositivo: input.dispositivo,
        activo: true,
        last_seen_at: new Date().toISOString(),
      },
      { onConflict: 'expo_push_token' },
    );
  if (error) throw new Error(`Error al registrar el dispositivo: ${error.message}`);
});

export const desactivarToken = withRepoLogging('deviceTokensRepository', 'desactivarToken', async (expoPushToken: string): Promise<void> => {
  const { error } = await getSupabaseAdmin().from('device_tokens').update({ activo: false }).eq('expo_push_token', expoPushToken);
  if (error) throw new Error(`Error al desactivar el dispositivo: ${error.message}`);
});

/** Da de baja dispositivos por id (ej. Expo avisó `DeviceNotRegistered`: la app se desinstaló o el token venció). */
export const desactivarTokensPorId = withRepoLogging('deviceTokensRepository', 'desactivarTokensPorId', async (ids: string[]): Promise<void> => {
  if (ids.length === 0) return;
  const { error } = await getSupabaseAdmin().from('device_tokens').update({ activo: false }).in('id', ids);
  if (error) throw new Error(`Error al desactivar dispositivos: ${error.message}`);
});

/** Tokens activos de un conjunto de residentes — usado para armar el fanout de un envío. */
export const findTokensActivosPorResidentes = withRepoLogging('deviceTokensRepository', 'findTokensActivosPorResidentes', async (residenteIds: string[]): Promise<DeviceToken[]> => {
  if (residenteIds.length === 0) return [];
  const { data, error } = await getSupabaseAdmin().from('device_tokens').select('*').in('residente_id', residenteIds).eq('activo', true);
  if (error) throw new Error(`Error al cargar dispositivos: ${error.message}`);
  return (data ?? []) as DeviceToken[];
});
