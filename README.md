# ALM Performance

Aplicación web (PWA) de entrenamiento personal de ALM Performance, con dos perfiles:
**entrenador** (gestiona clientes y rutinas) y **cliente** (entrena y registra sus resultados).

- Interfaz: React + TypeScript + Vite + Tailwind CSS.
- Datos y acceso: Firebase con el **plan gratuito Spark** (Authentication, Firestore y Hosting).
  No se usan Cloud Functions ni Cloud Storage, y no se activa ningún plan de pago.

## Documentación

- [Puesta en marcha en Windows](docs/PUESTA-EN-MARCHA.md): instalar, arrancar y probar la app.
- [Seguimiento del proyecto](docs/SEGUIMIENTO.md): qué está hecho, qué falta y decisiones tomadas.

## Órdenes principales

| Orden | Qué hace |
| --- | --- |
| `npm run emuladores` | Arranca Firebase en local (sin cuenta, datos de prueba). |
| `npm run crear-entrenador` | Crea una cuenta de entrenador de prueba en el emulador. |
| `npm run dev` | Abre la app en `http://localhost:5173` conectada al emulador. |
| `npm test` | Comprueba las reglas de seguridad con pruebas automáticas. |
| `npm run build` | Genera la versión final en `dist/`. |
| `npm run publicar` | Publica en Firebase Hosting (cuando exista el proyecto real). |
