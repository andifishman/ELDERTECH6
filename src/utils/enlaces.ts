// Abrir WhatsApp — nativo y web. (Las llamadas telefónicas se sacaron de la app: al exterior se cobraban.)
//
// Nativo (Android/iOS app): el esquema `whatsapp://` con respaldo a wa.me (sin canOpenURL: en Android 11+ miente
// sin <queries> en el manifest).
//
// Web / Safari iOS / PWA instalada:
//  - `whatsapp://` NO sirve: Safari muestra "Safari no puede abrir la página porque
//    la dirección no es válida" si WhatsApp no está instalado, y desde una PWA
//    standalone ni siquiera sale. Se usa SIEMPRE el enlace universal https://wa.me/,
//    que iOS/Android resuelven abriendo la app de WhatsApp si está instalada y la
//    página de WhatsApp Web si no.
//  - Android (Chrome / PWA instalada): `wa.me` desde una PWA se abre en una pestaña interna de
//    Chrome (barra violeta, página "Compartir en WhatsApp" con un botón "Abrir aplicación") y el
//    residente no sabe cómo volver. Ahí se usa un `intent://` con `package=com.whatsapp`, que salta
//    directo a la app de WhatsApp; si no está instalada, Chrome abre `wa.me` (S.browser_fallback_url).
import { Linking, Platform } from 'react-native';

function soloDigitos(telefono: string): string {
  return telefono.replace(/\D/g, '');
}

/** Lanza si no se pudo abrir WhatsApp. */
export async function abrirWhatsApp(telefono: string): Promise<void> {
  const numero = soloDigitos(telefono);
  if (Platform.OS === 'web') {
    const url = `https://wa.me/${numero}`;
    if (/Android/i.test(navigator.userAgent)) {
      // Salta directo a la app de WhatsApp (sin pasar por la página web). Mismo número y mismo chat que wa.me.
      window.location.href =
        `intent://send?phone=${numero}#Intent;scheme=whatsapp;package=com.whatsapp;` +
        `S.browser_fallback_url=${encodeURIComponent(url)};end`;
      return;
    }
    // _blank: así en el navegador se conserva la pestaña de ElderTech abierta y se
    // puede volver con "atrás"/cambiando de app. noopener: la pestaña nueva no
    // recibe acceso a window.opener.
    const ventana = window.open(url, '_blank', 'noopener,noreferrer');
    if (!ventana) window.location.href = url; // popup bloqueado: navegar en la misma pestaña
    return;
  }
  try {
    await Linking.openURL(`whatsapp://send?phone=${numero}`);
  } catch {
    await Linking.openURL(`https://wa.me/${numero}`);
  }
}
