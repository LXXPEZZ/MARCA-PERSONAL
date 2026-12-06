# Pruebas finales · ALM Performance (06/12/2026)

Fase 12 del plan: recorrido completo de los tres roles en móvil y ordenador, permisos, uso sin conexión y comprobar que
nada anterior se ha roto. Hechas con la versión compilada (la misma que se publica) contra el emulador de Firebase y
datos de prueba (nunca contra la app real ni sus datos).

## Resultado

| Prueba | Resultado |
| --- | --- |
| Pruebas automáticas (`npm test`: cálculos y reglas de seguridad de Firestore) | 117 de 117 OK |
| Compilación (`npm run build`) y lint (`npm run lint`) | OK, sin errores |
| Recorrido de pantallas: entrenador (15), cliente (12) e independiente (9), en móvil (390 px) y ordenador (1366 px) | 72 pantallas OK: sin errores en consola, sin pantallas en blanco ni cargas infinitas, sin desbordes horizontales |
| Acceso sin sesión a `/entrenador`, `/cliente` o `/independiente` | Vuelve a la portada |
| Un cliente que abre rutas de entrenador o de independiente (y al revés, para los tres roles) | Le devuelve a su propia sección |
| Permisos de datos entre entrenadores, clientes e independientes | Cubiertos por las pruebas de reglas (un entrenador no ve clientes de otro; un cliente solo ve lo suyo; lo de salud solo con consentimiento) |
| Sin conexión: cliente con la app ya abierta una vez, sin internet, recarga y navega | Se abre desde la caché (PWA) y muestra sus datos guardados (Hoy, Mi Progreso) |

No ha salido ningún fallo que corregir en este recorrido.

## Lo que solo se puede comprobar en la app publicada (Aaron)

Estas pruebas necesitan servicios reales o tu móvil, así que no se pueden hacer en el emulador:

1. **Publicar**: `git pull`, `npm install`, `npm run publicar`. Abre https://alm-performance.web.app y, si ves la versión
   vieja, cierra la app y ábrela otra vez (se actualiza sola).
2. **Entrar con Google** y **recuperar contraseña** (llega el correo).
3. **Invitar a un cliente** con el código y que entre desde otro móvil.
4. **Nutri AI**: generar un plan semanal y preguntar en el chat. Si sale un error de «App Check» o de permisos, avísame
   con una captura.
5. **Salto y velocidad con la cámara**: grabar un salto y una serie con tus vídeos reales y comparar con lo esperado.
6. **Instalar la app** en el móvil («Añadir a pantalla de inicio») y abrirla una vez sin internet.
7. **Informe en PDF** desde el móvil: «Guardar en PDF o imprimir» y comprobar que sale solo la hoja.
8. **Importar partidos**: pegar una lista copiada de la web de la FCF en el Calendario.

## Pendientes fuera del plan

- Google Sheets ↔ Rutinas (PR #21): espera el ID de cliente OAuth de Google Cloud.
- Fotos de progreso: aparcadas hasta que se pidan.
- Restaurar una copia de seguridad: no existe (solo descargar).
