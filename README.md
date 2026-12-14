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
