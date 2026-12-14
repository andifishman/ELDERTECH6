# ElderTech — Contexto del Proyecto

## Visión
App móvil exclusiva para residentes de geriátricos. Pensada para adultos mayores con dificultades tecnológicas.
Organización inicial: **Ledor Vador** (Buenos Aires, Argentina).

## Dos plataformas, un solo código
ElderTech existe en **dos versiones** — mismo código (Expo Router + React
Native Web), mismo backend, misma base de datos, pero cada una pensada para
un dispositivo distinto:
- **App nativa (APK, Android)** — vía EAS Build/Update. Para residentes con
  Android, que sí pueden tener el APK instalado normalmente.
- **Web / PWA (navegador, Safari)** — para residentes con **iPhone**, que no
  pueden tener la app nativa instalada en el celular. Se instala como ícono
  en la pantalla de inicio desde Safari (no App Store).

Dónde el navegador no puede hacer lo mismo que el celular (grabar audio,
hablar por voz, subir archivos, notificaciones, etc.) hay un adaptador por
plataforma — archivo `.web.ts(x)` al lado del nativo, que Metro elige solo en
web. **Un fix en el archivo nativo NO necesariamente aplica a la web, y
viceversa** — si el archivo tiene una contraparte `.web.ts(x)` (o un helper
dedicado como `src/utils/audioWeb.ts`), hay que revisar si el bug también
está ahí antes de asumir que ya quedó resuelto en ambas. Ver el detalle
completo de cada adaptador en `docs/WEB_PWA.md`.

## Público objetivo
- Adultos mayores (70–95 años)
- Nivel tecnológico bajo o muy bajo
- Posibles problemas de visión, motricidad o memoria

## Principios UX irrenunciables
- Botones grandes (mínimo 48pt táctil)
- Texto grande (body ≥ 17px, títulos ≥ 22px)
- Alto contraste
- Interfaz estable — elementos siempre en el mismo lugar
- Pocos pasos para cada acción
- TTS en todos los elementos importantes

## Arquitectura del proyecto

**En migración a BFF (backend-for-frontend)**: existe `backend/` (Node/TS,
Express, deploy como Vercel Functions) con un framework de Providers
(`backend/src/core/provider/`: ProviderManager + CircuitBreaker + Metrics +
RateLimitDetector) para todo módulo que hable con un vendor externo
intercambiable. Los módulos **Asistente, Clima y Radio ya están migrados** —
el cliente habla con `backend/`, nunca con Groq / Open-Meteo / las tablas de
Supabase de esos módulos directo. Actividades, Tutoriales, Contactos y el
backoffice siguen pendientes de migrar (ver el plan en
`C:\Users\49373638\.claude\plans\cuddly-tickling-spark.md`). Detalle completo
del framework de providers y el mapeo módulo→endpoint: ese mismo plan.

```
ELDERTECH6/
├── backend/                  # BFF — Node/TS/Express, Vercel Functions (ver arriba)
├── app/                      # Expo Router (file-based navigation)
│   ├── _layout.tsx           # Root: SafeArea + QueryProvider + RadioProvider
│   ├── index.tsx             # Home screen
│   ├── horarios/
│   │   ├── index.tsx         # Lista de actividades del día
│   │   └── [id].tsx          # Detalle de actividad
│   └── mas/
│       ├── index.tsx         # Menú Más
│       ├── clima.tsx         # Pantalla Clima
│       └── radio.tsx         # Pantalla Radio
├── src/
│   ├── components/           # Componentes reutilizables
│   │   ├── common/           # AppHeader, SpeakButton, LoadingState
│   │   ├── home/             # HomeCard
│   │   ├── horarios/         # ActividadCard, DaySelector
│   │   ├── clima/            # (pendiente: WeatherMain)
│   │   └── radio/            # RadioCard, NowPlayingBar
│   ├── constants/            # Colors, Typography, Spacing
│   ├── context/              # RadioContext (estado global del reproductor)
│   ├── hooks/                # useActividades, useClima, useRadios
│   ├── providers/            # QueryProvider (React Query)
│   ├── services/             # apiClient.ts (fetch al backend), supabase.ts (hoy todavía general — se angosta a solo auth cuando el resto de los módulos migre), actividadesService, climaService, radioService
│   ├── types/                # database.types, clima.types, radio.types
│   └── utils/                # dateUtils, tts
└── assets/
    ├── images/               # icon.png, splash.png, adaptive-icon.png (agregar manualmente)
    └── fonts/
```

## Navegación
- **Stack navigation** con Expo Router v4 — NO hay tabs
- Flujo: Home → Horarios → Detalle actividad
- Flujo: Home → Chat Ledor, ruta `/mas/hablemos` (incluye las conversaciones con familiares, con etiqueta "Familia"; la ruta `/mas/familia/[vinculoId]` es la conversación)
- Flujo: Home → Juegos (la ruta sigue siendo `/mas/juegos`)
- Flujo: Home → Radio (botón celeste; la ruta sigue siendo `/mas/radio`)
- Flujo: Home → Más → Clima / Tutoriales (ruta `/articulos`) / Sugerencias / Agrandar letra (ruta `/mas/accesibilidad`). La Agenda se sacó de la app (dic 2026; el módulo del backend sigue, sin pantalla ni cron). Nombres visibles: Asistente → "IA" / "Inteligencia artificial", Hablemos → "Chat Ledor", Novedades → "Esta semana" (las rutas no cambian)
- Si se mueve una sección de lugar, actualizar también la guía (`src/constants/comoUsarContenido.ts`) y el catálogo del asistente (`backend/src/services/assistant/secciones.ts`)

## Estado global
- **React Query**: caché de datos remotos (actividades, clima, radios)
- **RadioContext**: estado del reproductor de radio (una sola instancia en toda la app)

## Pendiente de implementar
- Pantalla Llamar (contactos del residente)
- Pantalla Artículos (guías y videos)
- Pantalla Asistente (chatbot IA)
- Pantalla Juegos
- Autenticación con Supabase Auth
- Perfil de usuario / residente
- Notificaciones de actividades

## Skills disponibles — usar siempre cuando aplique

El proyecto tiene skills locales en `.claude/skills/`. Invocarlas con `/nombre-skill` antes de implementar cuando aplique:

| Skills prioritarias para este proyecto | Cuándo |
|---|---|
| `/mobile-design` | Diseñar o revisar pantallas RN |
| `/frontend-design` | Componentes UI, estilos |
| `/senior-frontend` | Lógica compleja, hooks, contextos |
| `/senior-backend` | Servicios Supabase, queries |
| `/ui-design-system` | Tokens de diseño, colores, tipografía |
| `/ui-ux-pro-max` | UX para adultos mayores |
| `/accessibility-auditor` | Accesibilidad (botones 48pt, texto 17px) |
| `/figma-implement-design` | Implementar diseños de Figma |
| `/mermaid-diagrams` | Diagramas de arquitectura o flujo |

**Regla**: Al comenzar una tarea de código → revisar si alguna skill aplica → invocarla primero.

## Decisiones técnicas clave
1. **Open-Meteo** para clima — gratis, sin API key, buena cobertura
2. **expo-av** para radio — streaming de audio con soporte background
3. **@tanstack/react-query v5** — caché + refetch automático
4. **expo-speech** para TTS — soporte nativo iOS/Android en español
5. **Fallback de radios** hardcodeado para desarrollo sin Supabase
6. **ORG_ID** por env var en dev — en producción vendrá del perfil autenticado

## Sistema de Radio — Contexto importante
**Leer `.claude/RADIO_RESEARCH.md` antes de tocar cualquier cosa de radio.**

Resumen ejecutivo:
- La DB tiene 37 radios (actualizada 2026-05-26), columna `url_fallback` agregada
- La mayoría de "fallas" son artefactos de testing en Windows, NO problemas reales en Android
- 6 radios StreamTheWorld/Triton sí fallan en Android (Aspen, Blue, Metro, Rock&Pop, AM750, D Sports)
- NO migrar a React Native Track Player — Expo AV es correcto para este caso
- Fix pendiente: función `resolveStreamTheWorld(mount)` para resolver URLs dinámicas de Triton
