# Google Sheets: puesta en marcha

ALM sincroniza las rutinas con Google Sheets desde la propia app (opción A): sin servidor, sin Cloud Functions y dentro del plan gratuito Spark. Google solo da permiso para las hojas que crea ALM o que eliges tú (`drive.file`); ALM no ve el resto de tu Drive. El permiso vive en la memoria de la pestaña una hora y no se guarda en Firebase ni en la hoja.

Hasta que se rellena `VITE_GOOGLE_CLIENT_ID`, la opción de Google Sheets no aparece en la app.

## Pasos (una sola vez, unos 10 minutos)

Todo en la consola de Google Cloud del proyecto **alm-performance** (es el mismo proyecto que Firebase): <https://console.cloud.google.com/>, arriba elige `alm-performance`.

1. **Activar tres servicios.** Menú ☰ › *APIs y servicios* › *Biblioteca*. Busca y pulsa **Habilitar** en:
   - Google Sheets API
   - Google Drive API
   - Google Picker API
2. **Permiso que se pide a la gente.** Menú ☰ › *Google Auth Platform* (o *Pantalla de consentimiento de OAuth*):
   - *Acceso a datos* › **Añadir o quitar permisos** › marca `.../auth/drive.file` («Ver, editar, crear y eliminar solo los archivos de Google Drive que usas con esta aplicación») › Guardar.
   - *Público*: si pone «En prueba», pulsa **Publicar aplicación**. En modo prueba solo podrían conectar los usuarios de prueba. `drive.file` es un permiso no sensible, así que Google no exige una revisión de seguridad.
3. **ID de cliente.** *APIs y servicios* › *Credenciales* › en «ID de clientes de OAuth 2.0» abre **Web client (auto created by Google Service)** (lo creó Firebase para «Entrar con Google»):
   - En *Orígenes autorizados de JavaScript* comprueba que están `https://alm-performance.web.app` y `https://alm-performance.firebaseapp.com`. Si no, añádelos y guarda.
   - Copia el **ID de cliente** (acaba en `.apps.googleusercontent.com`).
4. **Clave del selector de hojas.** En la misma página, en «Claves de API», abre **Browser key (auto created by Firebase)**:
   - Si en *Restricciones de API* hay una lista, añade **Google Picker API** y guarda.
5. **Ponerlo en la app.** El ID de cliente no es un secreto (Google lo diseña para ir en la web). Puedes pegarlo en el hilo y lo añado yo, o hacerlo tú: abre `.env.production` y escribe
   `VITE_GOOGLE_CLIENT_ID=el-id-que-copiaste.apps.googleusercontent.com`
6. **Publicar:** `git pull`, `npm install`, `npm run publicar` (sube también las reglas nuevas).

## Qué no hay que hacer

- No crees «claves de cuenta de servicio» ni descargues archivos JSON de credenciales: no hacen falta.
- No actives el plan Blaze: nada de esto lo necesita.
- No compartas contraseñas ni «secretos de cliente» (*client secret*): la app no los usa.

## Límites gratuitos (comprobados el 03/12/2026)

- Google Sheets API: sin coste y sin límite diario; 60 peticiones por minuto por usuario y 300 por minuto para toda la app.
- Firestore Spark: 50.000 lecturas y 20.000 escrituras al día; la sincronización solo escribe cuando hay cambios.
