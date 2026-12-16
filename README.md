# DARK MUSCLE UNIVERSE

Aplicación fitness personal con estética premium black & red. Incluye seguimiento de entrenamientos, rutinas, medidas corporales, análisis de progresión, recomendaciones orientativas, sincronización cloud y funcionamiento PWA offline.

## Estado actual

La aplicación ya no es una demo exclusivamente local. La versión actual incorpora:

- Registro e inicio de sesión mediante **Supabase Auth**.
- Base de datos Supabase para perfiles, medidas, rutinas y entrenamientos.
- **Row Level Security (RLS)** en las tablas de usuario.
- Sincronización de datos entre dispositivos al iniciar/restaurar sesión.
- Guardado local y cola persistente para reintentar operaciones cuando vuelve la conexión.
- PWA instalable con Service Worker y shell disponible offline tras la primera carga online.
- Diagnóstico de conexión, sesión, Service Worker, cola, almacenamiento local y caché.
- Exportación e importación de copias JSON por cuenta.
- Registro de sesiones, series, repeticiones, carga, RIR, volumen y rutinas semanales.
- Biblioteca de ejercicios, analítica, progresión, sistema adaptativo y DARK MUSCLE AI COACH basado actualmente en reglas locales.

Los apartados históricos de fases anteriores se han condensado aquí para reflejar el estado vigente del proyecto.

## Arquitectura

- `index.html` — estructura y navegación.
- `styles.css` — diseño responsive.
- `app.js` — autenticación, dashboard, medidas, rutinas, historial y coordinación de datos.
- `supabase-client.js` — cliente Supabase, operaciones cloud y cola offline.
- `training.js` — registro y ejecución de entrenamientos.
- `routine-builder.js` — creador de programas semanales.
- `exercise-library.js` — biblioteca local e importación opcional desde wger.
- `progression.js` — análisis de progresión y récords estimados.
- `analytics.js` — volumen y frecuencia muscular.
- `coach.js` — recomendaciones basadas en reglas; no es un modelo generativo.
- `intelligent-system.js` — comparación entre programa y sesiones registradas.
- `adaptive-engine.js` — recomendaciones adaptativas basadas en historial.
- `diagnostics.js` — comprobaciones de solo lectura.
- `backup.js` — exportación y restauración JSON.
- `sw.js` y `manifest.webmanifest` — PWA y shell offline.
- `supabase/schema.sql` y `supabase/migration.sql` — definición y migración del esquema.

## Modelo de datos

Tablas principales:

- `dm_profiles`
- `dm_metrics`
- `dm_routines`
- `dm_workouts`

Las tablas de datos usan un identificador de propietario y un identificador heredado por registro. Las políticas RLS deben exigir que el propietario de cada fila coincida con `auth.uid()`. Los upserts usan la restricción única por `(user_id, legacy_id)`.

## Configuración

1. Crea un proyecto Supabase.
2. Ejecuta los scripts SQL incluidos en `supabase/` según las instrucciones de cada archivo.
3. Activa y verifica las políticas RLS de todas las tablas.
4. Configura Supabase Auth y los proveedores de acceso necesarios.
5. Configura en `supabase-client.js` la URL del proyecto y la clave pública Publishable.
6. Publica el proyecto estático mediante GitHub Pages o un hosting compatible.
7. Abre la app online al menos una vez para descargar el shell PWA antes de probar el modo offline.

**Nunca incluyas una clave `service_role`, secret key o credenciales administrativas en el frontend ni en el repositorio.** La clave Publishable es pública por diseño; la protección de los datos depende de RLS y de la validación del servidor.

## Sincronización y modo offline

- Los datos se guardan primero en el dispositivo y se envían a Supabase cuando es posible.
- Las operaciones pendientes se conservan en una cola local persistente y se procesan con una sesión Supabase válida.
- La cola limita las tablas permitidas, valida propietario e identificador y mantiene operaciones que no puede verificar.
- El Service Worker almacena el shell estático; no almacena respuestas autenticadas de Supabase.
- Sin conexión se puede abrir la interfaz previamente almacenada y consultar los datos locales. Las operaciones cloud, autenticación, importaciones externas y contenido no descargado requieren conexión.
- La recuperación cloud se produce al iniciar/restaurar sesión o recargar; no se ofrece sincronización realtime garantizada.

## Copias de seguridad

La exportación JSON incluye métricas, entrenamientos y rutinas de la cuenta autenticada. No incluye contraseñas, tokens ni claves. La restauración valida el formato y la cuenta, añade registros que faltan sin sobrescribir los existentes y encola los nuevos registros para su sincronización.

Mantén copias externas periódicas. Una copia local del navegador no sustituye un backup independiente de Supabase.

## Seguridad y límites conocidos

- Se usa una clave Publishable en el cliente; no debe existir una clave administrativa en el frontend.
- RLS debe mantenerse habilitado y verificarse en el panel Supabase para cada tabla.
- La validación del frontend y la cola offline complementan, pero **no sustituyen**, las políticas RLS del servidor.
- Las auditorías realizadas sobre el repositorio son estáticas y las pruebas funcionales descritas no equivalen a un pentest, revisión independiente ni auditoría completa de Supabase.
- Los datos locales del navegador pueden ser modificados por el propio usuario o por extensiones/código ejecutado en ese navegador; no deben considerarse una fuente de confianza para decisiones de seguridad.
- DARK MUSCLE AI COACH y Adaptive Engine son motores basados en reglas y datos registrados. No son un preparador humano ni un modelo de IA generativa conectado.
- Las recomendaciones de entrenamiento son orientativas y deben revisarse según técnica, recuperación y contexto individual.

## Pruebas funcionales realizadas

Según las comprobaciones manuales realizadas en el navegador y Supabase:

- Inicio de sesión y recuperación de datos cloud.
- Restauración de rutinas y métricas en otra sesión de navegador.
- Creación, sincronización y borrado de entrenamientos.
- Guardado offline, reintento al recuperar conexión y verificación de filas en Supabase.
- Restauración de una copia de prueba y sincronización de un registro ficticio nuevo.
- Instalación PWA en Windows y apertura offline tras precargar el shell.
- Actualización controlada del Service Worker.
- Diagnóstico local con sesión activa y cola vacía.

Estas pruebas validan los flujos comprobados, no todas las combinaciones posibles ni la seguridad frente a un atacante.

## Ejecutar localmente

Abre la aplicación desde un servidor estático local o publícala en GitHub Pages. Para autenticación y datos cloud, configura primero Supabase y sirve la app desde un origen autorizado.

DARK MUSCLE © 2026 — DISCIPLINE BUILDS EVERYTHING.
