// Al tocar una notificación (app en background/cerrada), navega a la pantalla indicada y la marca como abierta.
// Versión NATIVA (expo-notifications). En web Metro usa useNotificationTapHandler.web.ts.
import { useEffect } from 'react';
import { useRouter } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { PANTALLA_A_RUTA } from '@/utils/pushNotifications';
import { marcarNotificacionAbierta } from '@/services/notificationsService';

export function useNotificationTapHandler() {
  const router = useRouter();

  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response.notification.request.content.data as
        | { notificationId?: string; pantallaDestino?: string; conversationId?: string }
        | undefined;
      if (data?.notificationId) void marcarNotificacionAbierta(data.notificationId).catch(() => {});

      if (data?.pantallaDestino === 'hablemos' && data.conversationId) {
        router.push(`/mas/hablemos/${data.conversationId}` as never);
        return;
      }
      const ruta = data?.pantallaDestino ? PANTALLA_A_RUTA[data.pantallaDestino] : undefined;
      if (ruta) router.push(ruta as never);
    });
    return () => sub.remove();
  }, [router]);
}
