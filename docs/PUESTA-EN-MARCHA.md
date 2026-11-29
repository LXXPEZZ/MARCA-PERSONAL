# Puesta en marcha en Windows

Esta guía sirve para probar la app en tu ordenador con datos de prueba. No necesitas
cuenta de Firebase para esto: todo funciona con el emulador local, que es gratis.

## 1. Instalar los programas (una sola vez)

1. **Node.js**: descarga la versión LTS desde <https://nodejs.org> e instálala con las opciones por defecto.
2. **Java** (lo necesita el emulador de Firebase): instala «Microsoft Build of OpenJDK 21» desde
   <https://learn.microsoft.com/java/openjdk/download>.
3. **Git**: descárgalo desde <https://git-scm.com/download/win> e instálalo con las opciones por defecto.

Para comprobarlo, abre **PowerShell** y escribe `node -v`, `java -version` y `git --version`.
Cada orden debe mostrar un número de versión.

## 2. Descargar el proyecto

En PowerShell:

```powershell
cd $HOME\Documents
git clone https://github.com/LXXPEZZ/marca-personal.git
cd marca-personal
npm install
```

## 3. Arrancar la app con datos de prueba

Necesitas **dos ventanas** de PowerShell abiertas en la carpeta `marca-personal`.

**Ventana 1**, deja esto funcionando:

```powershell
npm run emuladores
```

Espera a ver «All emulators ready». Los datos de prueba se guardan en la carpeta `.emulador`
al cerrar con Ctrl + C.

**Ventana 2**, solo la primera vez, crea tu cuenta de entrenador de prueba:

```powershell
npm run crear-entrenador -- tu@email.com UnaContraseña "Aaron"
```

Después, arranca la app:

```powershell
npm run dev
```

Abre <http://localhost:5173> en el navegador e inicia sesión con ese email y contraseña.

## 4. Probar el alta de un cliente

1. En **Clientes**, pulsa «Invitar cliente», escribe un nombre y un email inventado.
2. Copia el enlace y ábrelo en otra ventana de incógnito (así no se mezcla con tu sesión).
3. Crea la contraseña: entrarás como ese cliente.
4. En tu panel verás al cliente en la lista, y podrás editar su ficha o desactivar su acceso.

El panel de los emuladores (<http://localhost:4000>) muestra los datos guardados.

## 5. Más adelante: el proyecto real

Cuando toque publicar, crearemos juntos el proyecto gratuito de Firebase (plan Spark) y
rellenaremos el archivo `.env.local` siguiendo `.env.example`. Nunca hace falta activar un plan de pago.

**Tu cuenta de entrenador real** se crea así, una sola vez:

1. En la consola de Firebase, *Authentication > Usuarios > Añadir usuario*, con tu email y contraseña.
   Copia el «UID de usuario» que aparece.
2. En *Firestore Database*, crea la colección `users` y un documento cuyo ID sea ese UID, con los campos:
   `role` = `trainer` (texto), `displayName` = tu nombre (texto), `email` = tu email en minúsculas (texto),
   `createdAt` = la fecha de hoy (marca de tiempo).
