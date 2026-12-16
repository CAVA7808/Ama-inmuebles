# AMA Inmuebles y Capital · app y sitio web

Una sola base de código genera **la app de iOS, la app de Android y el sitio web**. Todo comparte la misma base de datos en Supabase: lo que un propietario sube desde el celular aparece en la web y viceversa.

**Qué hace**
- **Propiedades:** catálogo con filtros por operación, giro y municipio; ficha con fotos, video, botón de WhatsApp y formulario "Me interesa".
- **Publicar:** el propietario llena los datos, sube hasta 12 fotos y un video, o pide una sesión de fotos AMA.
- **Mi cuenta:** entrada con código por correo (sin contraseña) y estado de sus propiedades enviadas.
- **Póliza jurídica:** cotizador por paquete, solicitud con datos del arrendador, inquilino y obligado solidario, y carga privada de documentos.
- **Panel AMA** (solo administradores): aprobar, rechazar o retirar propiedades; ver datos del propietario; responder interesados por WhatsApp o correo; revisar solicitudes de póliza, abrir documentos y emitir la póliza.
- **Avisos automáticos** (opcional): correo y WhatsApp al equipo cuando llega una propiedad o un interesado.

## 1. Base de datos (Supabase), una sola vez
1. Crea un proyecto en https://supabase.com (región más cercana: us-east o us-west).
2. Abre **SQL Editor**, pega todo `supabase/schema.sql` y ejecútalo.
3. En **Authentication > Providers > Email** deja activado el correo. En **Email Templates > Magic Link** pon `{{ .Token }}` en el mensaje para que llegue el código de 6 dígitos.
4. Copia `.env.example` como `.env` y llena `EXPO_PUBLIC_SUPABASE_URL` y `EXPO_PUBLIC_SUPABASE_ANON_KEY` (Settings > API).
5. Entra a la app con tu correo y luego, en SQL Editor, hazte administrador:
   `update public.profiles set role = 'admin' where id = (select id from auth.users where email = 'TU_CORREO');`

### Pólizas jurídicas (proyectos ya creados)
Si tu base se creó antes del 1-dic-2026, corre una vez `supabase/migrations/002_polizas.sql` en el SQL Editor. Crea la tabla de solicitudes de póliza y la carpeta privada `polizas` para documentos (INE, comprobantes), que solo ven el cliente que los subió y los administradores.

## 2. Probar en tu computadora
```
npm install
npx expo start        # escanea el QR con la app Expo Go, o pulsa "w" para web
```

## 3. Sitio web en GitHub Pages (gratis)
1. En el repositorio: **Settings > Pages > Source: GitHub Actions**.
2. En **Settings > Secrets and variables > Actions** agrega `EXPO_PUBLIC_SUPABASE_URL` y `EXPO_PUBLIC_SUPABASE_ANON_KEY`. El WhatsApp (81 1795 3766) y el correo (amacorporativo@gmail.com) de AMA ya vienen configurados en el código.
3. Cada push a `main` publica en `https://<usuario>.github.io/Ama-inmuebles/`.
4. **Dominio propio después:** en Settings > Pages agrega el dominio, crea el registro DNS que indica GitHub y cambia `experiments.baseUrl` en `app.json` a `""`.

## 4. App en App Store y Google Play
Necesitas Apple Developer (99 USD/año) y Google Play Console (25 USD una vez), de preferencia a nombre de la empresa. No hace falta una Mac.
```
npx eas-cli@latest login
npx eas-cli@latest build --platform all --profile production
npx eas-cli@latest submit --platform all
```
Para probar en Android antes de publicar: `npx eas-cli@latest build --platform android --profile preview` genera un APK instalable.

## 5. Avisos automáticos por correo y WhatsApp (opcional)
1. Correo: crea cuenta en https://resend.com y verifica el dominio.
2. WhatsApp: en https://developers.facebook.com crea una app de WhatsApp Business, registra el número y una plantilla `aviso_ama` en español (es_MX) con una variable en el cuerpo.
3. Publica la función y sus secretos:
```
npx supabase functions deploy notificar --no-verify-jwt
npx supabase secrets set RESEND_API_KEY=... AVISOS_EMAIL_FROM="AMA <avisos@tudominio>" AVISOS_EMAIL_TO=amacorporativo@gmail.com \
  WHATSAPP_TOKEN=... WHATSAPP_PHONE_ID=... WHATSAPP_TO=528117953766 WHATSAPP_TEMPLATE=aviso_ama WEBHOOK_SECRET=...
```
4. En **Database > Webhooks** crea dos webhooks (INSERT en `properties` y en `leads`) hacia la función `notificar`, con el encabezado `x-webhook-secret` igual a `WEBHOOK_SECRET`.

## 6. Publicar en portales con EasyBroker (opcional)
La web y la app siguen siendo la base. EasyBroker solo sirve de canal: cuando apruebas una propiedad en el Panel AMA, se manda sola a EasyBroker y de ahí a los portales que conectes (Inmuebles24, Vivanuncios, Lamudi, Mercado Libre, Pincali...). Requiere un plan de paga de EasyBroker.
1. Corre una vez `supabase/migrations/003_easybroker.sql` en el SQL Editor (agrega el código postal y el estado de EasyBroker).
2. En EasyBroker: **Configuraciones > API para programadores**, copia la API key.
3. Publica la función y sus secretos:
```
npx supabase functions deploy easybroker --no-verify-jwt
npx supabase secrets set EASYBROKER_API_KEY=... EASYBROKER_AGENT=amacorporativo@gmail.com WEBHOOK_SECRET=...
```
4. En **Database > Webhooks** crea un webhook en `properties` para **UPDATE** y **DELETE** hacia la función `easybroker`, con el encabezado `x-webhook-secret` igual a `WEBHOOK_SECRET`.

Cómo funciona:
- **Publicar** en el Panel la crea en EasyBroker como publicada. **Quitar del catálogo** o borrarla la pasa a "no publicada" (sale de los portales, no se borra).
- En "Publicadas" cada ficha dice su estado en EasyBroker y tiene el botón **Enviar a EasyBroker** para reintentar o actualizar cambios.
- EasyBroker exige la colonia tal como la tiene registrada. La función la busca con el código postal y el texto de la dirección; si no la reconoce, la sube como borrador para que corrijas la ubicación en EasyBroker.
- Las fotos se mandan por URL (EasyBroker pide mínimo 500 px y máximo 6 MB). Los videos no, porque EasyBroker solo acepta enlaces de YouTube.
- Para probar sin cuenta: `EASYBROKER_API_URL=https://api.stagingeb.com/v1` con la llave de pruebas de https://dev.easybroker.com/docs/api-de-easybroker

## Estructura
```
src/app/            pantallas (cada archivo es una ruta)
  (tabs)/index.tsx    catálogo
  (tabs)/publicar.tsx formulario del propietario
  (tabs)/cuenta.tsx   acceso y "mis propiedades"
  propiedad/[id].tsx  ficha
  panel.tsx           panel de administración
src/lib/            Supabase, sesión, catálogo, estilos
supabase/schema.sql tablas, reglas de acceso y almacenamiento
supabase/functions/notificar  avisos por correo y WhatsApp
supabase/functions/easybroker propiedades aprobadas -> EasyBroker -> portales
```
