# Revista digital y cuentas de lectores

## Cómo funciona

- `/revista` lista las ediciones; `/revista/<edición>` es el visor (page-flip).
- Las páginas son imágenes WebP guardadas en Cloudflare KV (`PRICES_KV`) bajo
  `revista:<edición>:<NN>`, en base64. Las sirve `/api/revista/<edición>/<n>`.
- Las primeras `previewPages` páginas son públicas; el resto exige una cuenta
  verificada (`src/data/editions.ts`).
- Cuentas en Cloudflare D1 (`DB`, base `evirexion-cuentas`). Las tablas se crean
  solas la primera vez. Contraseñas con PBKDF2; sesiones y enlaces de correo
  guardados solo como hash.
- Correos (activación y cambio de contraseña) con Resend: `RESEND_API_KEY` y
  `ACCOUNT_FROM_EMAIL`.
- Aviso y política de datos (Ley 1581): `src/lib/legal.ts` y `/privacidad`.
  Cuando haya NIT, llenar `nit` y `legalName` en `src/lib/legal.ts`.

## Subir las páginas de una edición

```bash
npx wrangler kv bulk put revista-upload/revista-2026-10.json --binding PRICES_KV --remote
```

## Nueva edición

1. Exportar el PDF desde Canva.
2. Convertir cada página a WebP de 1100 px de ancho y armar el JSON
   `[{ "key": "revista:<edición>:01", "value": "<base64>" }, …]`.
3. Guardar el JSON como `revista-upload/revista-<edición>.json`, permitirlo en
   `.gitignore` (línea `!/revista-upload/revista-<edición>.json`) y agregar la edición **al principio** de
   `EDITIONS` en `src/data/editions.ts`. La primera de la lista es la que sale
   en `/revista` y en el inicio; las demás pasan solas a `/ediciones`.

Las ediciones salen el 17 de cada mes (`RELEASE_DAY`); el aviso con la cuenta
regresiva está en `src/components/magazine/NextEditionBadge.tsx`.

Subida automática: al hacer merge, el build de Cloudflare corre
`scripts/upload-revista.mjs` (`prebuild`), que sube a KV cada
`revista-upload/revista-*.json` del repo cuya última página aún no esté en KV.
Si la subida falla, el build falla y la web sigue con la edición anterior. El
comando manual de arriba sigue sirviendo si hace falta.

## Aviso de nuevos lectores y lista de suscriptores

- Cuando un lector activa su cuenta por primera vez llega un aviso a
  `cuentas@evirexion.com` (cambiable con la variable `ACCOUNT_NOTIFY_EMAIL`).
- `/cuenta/suscriptores` muestra la lista y la descarga para Excel. Solo la ven
  los lectores cuyos correos estén en el secreto `ADMIN_EMAILS` (separados por
  coma): `npx wrangler secret put ADMIN_EMAILS`.

## Continuar con Google

- Rutas: `/api/auth/google/start` → Google → `/api/auth/google/callback`.
  Lectores nuevos pasan por `/cuenta/google` para autorizar el tratamiento de
  datos antes de crear la cuenta.
- Secretos: `GOOGLE_OAUTH_CLIENT_ID` y `GOOGLE_OAUTH_CLIENT_SECRET`. Sin ellos
  el botón no aparece.
- URI de redirección autorizado en Google Cloud:
  `https://evirexion.com/api/auth/google/callback` (y la de workers.dev si se usa).

## Eliminar a un lector

En `/cuenta/suscriptores`, botón "Eliminar" (solo administradores). Borra la
cuenta, sus sesiones y enlaces pendientes. Borrar a alguien de un Excel
descargado no lo elimina de la web.
