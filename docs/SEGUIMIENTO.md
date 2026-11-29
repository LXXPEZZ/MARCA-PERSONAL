# Seguimiento del proyecto — ALM Performance

Última actualización: 29/11/2026

## Estado

**Fase 1, primera entrega**: base del proyecto, acceso y gestión de clientes.

### Hecho y probado
- Proyecto React + TypeScript + Vite + Tailwind, PWA instalable con iconos de la marca.
- Sistema de diseño: modo oscuro, azul cobalto (#4F7CFF; #3D6BF5 en botones para contraste AA),
  tipografías Archivo e Inter alojadas en la propia app, componentes reutilizables.
- Login con email y contraseña, recuperación de contraseña por email (gratuito en Firebase).
- Roles entrenador y cliente con rutas protegidas.
- Invitación de clientes con enlace de un solo uso (7 días), envío por WhatsApp o copia.
- Alta del cliente con el enlace: crea su usuario y su ficha en una sola operación.
- Panel del entrenador (resumen), lista de clientes con filtros, ficha editable,
  desactivar, reactivar y archivar acceso (nunca se borra el historial).
- Inicio y perfil del cliente; pantalla de «acceso en pausa» si está desactivado.
- Reglas de seguridad de Firestore con 20 pruebas automáticas en el emulador.
- Recorrido completo probado en navegador: invitar, registrarse, editar ficha, desactivar y reactivar.
- Ejercicios de cada cliente (decisión de Aaron, 29/11: sin biblioteca aparte). Desde la ficha del cliente
  el entrenador añade los ejercicios que quiera (series, repeticiones, descanso, notas y enlace de vídeo de
  YouTube o Vimeo), los ordena, edita y quita. El cliente los ve en «Hoy» con el vídeo desplegable.

### Siguiente entrega (Fase 1)
1. ~~Ejercicios por cliente con vídeo~~ (hecho).
2. Constructor básico de rutinas y plantillas.
3. Asignación de entrenamientos con copia congelada.
4. Modo entrenamiento del cliente con registro sin conexión.
5. Historial y vista de resultados del entrenador.
6. Botón «Exportar todo», publicación en Firebase Hosting y prueba en un móvil real.

### Pendiente de revisar antes de tener clientes reales
- Textos legales y consentimiento (RGPD), especialmente para datos de salud.
- Crear el proyecto real de Firebase (plan Spark) y la cuenta de entrenador real.

## Decisiones
- Firebase plan gratuito Spark. Sin Cloud Functions ni Cloud Storage. Nunca activar un plan de pago
  sin aprobación expresa de Aaron.
- Toda la seguridad vive en `firestore.rules` y se prueba con `npm test`.
- Las fichas de cliente usan como ID el UID del cliente. Los demás datos llevarán `clientId` y `trainerId`.
- Lo planificado (plantillas, entrenamientos asignados con copia congelada) irá separado de lo realizado
  (sesiones y series).
- XP con identificadores fijos por motivo, para que no se puedan repetir. Nivel: pasar de n a n+1 cuesta 100·n XP.
- Vídeos: enlaces de YouTube o Vimeo; Performance Lab analizará vídeos en el móvil sin subirlos.
- Semana de lunes a domingo en la zona horaria del cliente (Europa/Madrid por defecto).

## Notas técnicas
- `npm audit` avisa de una vulnerabilidad en `@grpc/grpc-js`, que solo usa el SDK de Firebase en Node.js
  (servidor). La app web no la incluye. Se resolverá al actualizar Firebase.
- El paquete principal pesa unos 300 KB comprimido, casi todo Firebase. Se dividirá por rutas más adelante.
