# DARK MUSCLE UNIVERSE

Centro de control fitness con estética premium black & red.

## MVP 0.1.0
- Pantalla de registro e inicio de sesión en modo demo local.
- Dashboard con estadísticas de entrenamiento y medidas.
- Registro de peso, cintura, pecho y brazo.
- Historial de sesiones de entrenamiento.
- Creador y listado de rutinas.
- Diseño responsive para escritorio y móvil.

## Ejecutar
Es una aplicación estática: abre `index.html` en un navegador o publícala con GitHub Pages.

## Importante: modo demo
Los perfiles y datos se guardan en `localStorage` del navegador. No existe todavía autenticación segura ni sincronización entre dispositivos. No uses una contraseña que utilices en otros servicios. La siguiente fase será conectar autenticación y base de datos real.

## Estructura
- `index.html` — estructura de la aplicación.
- `styles.css` — identidad visual y estilos responsive.
- `app.js` — navegación, formularios y persistencia local.

DARK MUSCLE © 2026 — DISCIPLINE BUILDS EVERYTHING.

<!-- Pages deployment refresh: no application changes. -->

## Fase 11 · Supabase Data Core

Se incorpora `supabase/schema.sql` como base de datos preparada para la futura conexión con Supabase:
- Perfiles vinculados a Supabase Auth.
- Medidas corporales, rutinas y entrenamientos.
- Políticas Row Level Security (RLS) para que cada cuenta solo pueda acceder a sus propios registros.
- Campos `payload` JSONB para conservar los datos originales durante la migración.
- Identificadores legacy para relacionar los registros locales con los nuevos registros remotos.

### Estado de la integración

Este commit **solo prepara el esquema SQL**. La aplicación publicada continúa usando el almacenamiento local del navegador. Todavía no hay conexión activa con Supabase ni migración automática de datos.

### Preparación

1. Crear un proyecto en Supabase.
2. Abrir **SQL Editor** y ejecutar el contenido de `supabase/schema.sql`.
3. Configurar Supabase Auth y verificar las políticas RLS.
4. En una fase posterior, integrar el cliente Supabase mediante configuración pública segura y migración controlada.

No introducir nunca la clave `service_role` en archivos del frontend ni en el repositorio. La clave pública `anon/publishable` puede usarse en el cliente cuando RLS esté correctamente configurado.


## Fase 11.1 · Cliente Supabase inicializado

- Se añade `supabase-client.js` con la URL del proyecto y la clave pública Publishable.
- Se carga Supabase JS v2 desde jsDelivr antes de los módulos de la aplicación.
- El cliente queda disponible como `window.dmSupabase`.
- La clave Publishable está diseñada para uso público en navegador; la seguridad de los datos depende de las políticas RLS.
- No se incorpora ninguna clave `service_role` o `secret`.
- **Esta fase todavía no cambia el login ni sincroniza datos.** La aplicación conserva el modo local hasta completar autenticación, migración y sincronización verificadas.


## Fase 11.3 · Integración inicial de Supabase Auth

- Registro e inicio de sesión con correo y contraseña mediante Supabase Auth.
- Restauración de sesión persistente y cierre de sesión remoto.
- Si existe un usuario local con el mismo correo, sus medidas, rutinas y entrenamientos se migran mediante `legacy_id` y upsert idempotente.
- El almacenamiento local solo se remapea después de confirmar las escrituras remotas; no se elimina el historial.
- Si la confirmación de correo está activa, el usuario debe verificar su email antes de iniciar sesión.
- La sincronización bidireccional de cambios nuevos desde todos los módulos todavía está pendiente; esta fase migra el historial local existente al autenticarse.
- Nunca se envía la contraseña local antigua a Supabase ni se usa una clave service_role en el navegador.


## Fase 14 · Auditoría inicial y resiliencia

- Revisión estática del esquema Supabase: RLS está habilitado en perfiles, medidas, rutinas y entrenamientos; las políticas limitan cada operación a filas cuyo propietario coincide con `auth.uid()`.
- La clave del cliente es Publishable. No se encontró una clave `service_role` en los archivos revisados.
- Los índices únicos por `(user_id, legacy_id)` respaldan los upserts idempotentes.
- Se añade recuperación degradada: si Supabase falla después de validar la sesión, la app permite entrar con la copia local de ese dispositivo y muestra un aviso. No convierte los datos locales en datos sincronizados; los cambios hechos sin conexión deberán sincronizarse cuando se implemente/reintente una cola de pendientes.
- La sincronización entre dispositivos se realiza al restaurar/iniciar sesión o recargar la app; no es sincronización instantánea en tiempo real.
- Auditoría estática del repositorio; no sustituye una prueba de penetración ni una revisión de la configuración real del panel Supabase.


## Fase 15.1 · Offline Queue Engine (primera implementación)

- Se incorpora una cola persistente en `localStorage` para cambios pendientes de entrenamientos, rutinas y medidas.
- Los cambios se guardan primero en el dispositivo y se encolan si la escritura remota falla.
- La cola conserva operaciones de alta/actualización y borrado, deduplicadas por tabla, usuario e identificador heredado.
- Al recuperar conexión, al restaurar el cliente Supabase y al iniciar la app, el motor intenta enviar los cambios pendientes del usuario autenticado.
- Se muestra un indicador discreto del estado de conexión y del número de operaciones pendientes.
- La cola solo confirma una operación cuando Supabase responde sin error; si falla, conserva el elemento para un nuevo intento.
- Esta fase no incluye todavía apertura completa sin conexión (PWA/service worker), ni garantiza que todos los módulos auxiliares estén disponibles offline. La prueba funcional de cola está pendiente tras el despliegue.

## Fase 16 · PWA y caché offline inicial

- Se añade `manifest.webmanifest` para permitir instalar DARK MUSCLE como aplicación cuando el navegador lo admita.
- Se añade `sw.js` para precargar el shell de la aplicación (HTML, CSS, módulos JS, manifiesto e icono).
- El Service Worker sirve los recursos locales desde caché y mantiene una copia de dependencias estáticas externas (Supabase JS desde jsDelivr y fuentes) después de una carga online correcta.
- Las peticiones a la API de Supabase (`*.supabase.co`) no se almacenan en caché: los datos privados siguen dependiendo de la sesión, RLS y de la cola de sincronización.
- Se registra el Service Worker al terminar la carga de la página.

### Límites y prueba pendiente

- La primera instalación y la primera carga del shell requieren conexión.
- El modo offline permite abrir la interfaz previamente almacenada; no garantiza que el inicio de sesión, consultas remotas, importación wger ni contenido que nunca se haya cargado funcionen sin red.
- La cola offline de entrenamientos, rutinas y medidas sigue siendo la encargada de conservar y enviar cambios pendientes.
- Esta implementación inicial debe probarse en el navegador real: cargar online, comprobar que el Service Worker queda activo, cerrar/abrir y después activar modo offline.
- No se borra `localStorage`, IndexedDB ni la base de datos Supabase al actualizar la caché.


## Fase 17.2 · Detección y aplicación controlada de actualizaciones

- Se versiona la caché del shell para que cada despliegue pueda precargar una copia nueva sin reutilizar la caché anterior.
- La aplicación comprueba actualizaciones al abrirse y después cada 60 minutos mientras permanece abierta.
- El nuevo Service Worker puede activarse sin esperar a cerrar todas las ventanas.
- Si una actualización toma el control de una página ya abierta, se pregunta antes de recargar para evitar perder formularios o trabajo sin guardar.
- Si el usuario aplaza la recarga, la nueva versión se aplicará al recargar o volver a abrir la aplicación.
- Las comprobaciones requieren conexión; el contenido ya almacenado sigue disponible offline.


## Fase 19 · Backup & Restore Engine

- Se incorpora backup.js y la sección Copias de seguridad.
- Exportación JSON por cuenta: entrenamientos, rutinas y métricas corporales.
- El archivo no incluye contraseñas, tokens ni claves de Supabase.
- Restauración validada: solo admite copias de la misma cuenta y versión de formato.
- La importación añade registros que faltan y conserva sin cambios los que ya existen.
- El archivo se valida antes de habilitar la restauración; límite de tamaño: 10 MB.
- La restauración modifica la copia local del navegador. No sustituye una copia de Supabase ni fuerza una sincronización remota.
- El shell PWA se versiona a dark-muscle-shell-v5 e incluye el nuevo módulo para uso offline tras su primera descarga.
