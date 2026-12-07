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
- Reglas de seguridad de Firestore con 37 pruebas automáticas en el emulador.
- Recorrido completo probado en navegador: invitar, registrarse, editar ficha, desactivar y reactivar.
- Ejercicios de cada cliente (decisión de Aaron, 29/11: sin biblioteca aparte). Desde la ficha del cliente
  el entrenador añade los ejercicios que quiera (series, repeticiones, descanso, notas y enlace de vídeo de
  YouTube o Vimeo), los ordena, edita y quita. El cliente los ve en «Hoy» con el vídeo desplegable.
- Modo entrenamiento: el cliente empieza, apunta peso, reps y RPE por serie, observaciones por serie,
  por ejercicio y generales, con temporizador de descanso. Funciona sin conexión y se sube al volver.
  Al terminar queda cerrado en el historial (no se puede cambiar). El entrenador lo ve en la ficha.
- «Exportar todo» en el panel del entrenador (copia en JSON) y «Descargar mis datos» en el perfil del
  cliente (portabilidad RGPD). Restaurar desde la copia aún no está hecho.

### Siguiente entrega (Fase 1)
1. ~~Ejercicios por cliente con vídeo~~ (hecho).
2. ~~Modo entrenamiento con registro sin conexión y observaciones~~ (hecho).
3. ~~Historial del cliente y resultados para el entrenador~~ (hecho, versión básica).
6. ~~Botón «Exportar todo»~~ (hecho). Falta publicar en Firebase Hosting (necesita a Aaron) y probar en un móvil real.

### Medición (Performance Lab)
- ~~Medición corporal~~ (hecho): peso, perímetros y pliegues; % de grasa con Jackson-Pollock 3 o 7 pliegues
  + Siri, masa grasa y magra, IMC, cintura/altura, cintura/cadera, diferencias con la medición anterior y avisos
  (faltan datos, edad fuera del rango de la fórmula). Sexo y fecha de nacimiento en la ficha. El cliente la ve
  en su perfil. Incluida en «Exportar todo».
- ~~Altura de salto~~ (hecho): vídeo analizado en el móvil (no se sube), avance fotograma a fotograma, detección
  de fps, corrección de cámara lenta, h = g·t²/8 con margen de error según fps. Lo pueden medir entrenador y cliente.
  Probado con un vídeo sintético de 30 fotogramas de vuelo a 60 fps → 500 ms → 30,7 cm.
- ~~Velocidad de la carga~~ (hecho): escala con el diámetro del disco, seguimiento automático del disco fotograma a
  fotograma, velocidad media y pico, recorrido; perfil carga-velocidad por ejercicio (regresión lineal) y 1RM
  estimado con velocidad mínima editable. Vídeo sintético a 1,00 m/s → media 0,99 y pico 1,04.
- Pendiente: comprobar salto y velocidad con vídeos reales de móvil.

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

## 29/11/2026 · Evolución, paso 1: diseño y navegación

Aaron aprobó el plan de la Fase 1 de la evolución (auditoría en Claude Docs) y pidió empezar por el diseño.

- Sistema de diseño documentado en `docs/DISENO.md` (colores, tipografía, espacios, movimiento, navegación).
- Pantalla de bienvenida en `/` para quien no ha iniciado sesión: logo vertical, frase, «Iniciar sesión» y «Crear cuenta».
- «Crear cuenta» sin enlace explica que el acceso es por invitación y deja pegar el enlace recibido.
- Pantallas de acceso con el mismo fondo, flecha para volver y animación de entrada.
- `AppShell` común: barra lateral en ordenador y barra inferior en móvil para entrenador **y** cliente (antes el cliente no tenía barra lateral).
- Comprobado con Playwright (móvil iPhone 13 y ordenador 1440 px): bienvenida, crear cuenta (enlace válido e inválido), login, panel, clientes, alta de cliente pegando el enlace, cerrar sesión. Repetido el flujo de entrenamiento sin conexión: sigue funcionando.
- Pendiente para el paso 2: acceso con Google (necesita activarlo en la consola) y código corto de vinculación.

## 29/11/2026 · Evolución, paso 2: acceso con Google, código de vinculación y RGPD

- **Google:** botón «Continuar con Google» en bienvenida, login y registro. Ventana emergente y, si el navegador la bloquea, redirección.
  Entrar con Google no da acceso: sin perfil, la app pide el código de vinculación.
- **Código de vinculación** de 12 caracteres sin letras confundibles (ABCD-EFGH-2345). Sirve una vez, solo para el email
  invitado y caduca en 7 días. Se acepta escrito en minúsculas, con o sin guiones, o pegando el enlace. Los enlaces antiguos siguen valiendo.
- **Email distinto:** si alguien entra con Google con otro email, se le explica y puede cerrar sesión.
- **Consentimiento RGPD** obligatorio al darse de alta (casilla + fecha `privacyAcceptedAt` exigida por las reglas).
- **Política de privacidad** en `/privacidad` (texto base). Faltan los datos del responsable en `src/brand/legal.ts`.
- Reglas: invitaciones con código de 12 a 64 caracteres; el usuario cliente debe incluir `privacyAcceptedAt`. 40 pruebas OK (3 nuevas).
- E2E con emuladores: Google (credencial de prueba del emulador), vincular con código en minúsculas, consentimiento obligatorio,
  volver a entrar con Google, email que no coincide. La ventana real de Google no se puede abrir en este entorno: hay que probarla en el móvil.
- **Para activarlo en producción:** Firebase > Authentication > Método de acceso > Google > Habilitar.

## 29/11/2026 · Evolución, paso 3: ficha del cliente ampliada, búsqueda y filtros

- Ficha agrupada en Datos personales (nombre, teléfono, sexo, nacimiento con **edad automática**), Entrenamiento
  (nivel, objetivos, disponibilidad, material, historial deportivo) y Salud (lesiones y antecedentes, con aviso de minimizar datos).
- Cabecera con edad, nivel y fecha de incorporación. Tarjeta «Peso y altura» con la última medición (sin duplicar datos).
- **Observaciones privadas** en una colección aparte `clientPrivate/{clientId}` que el cliente no puede leer. Se incluyen en «Exportar todo».
- Lista de clientes: **búsqueda** por nombre o email (sin importar tildes) y **filtro por nivel**, además del estado.
- Reglas: campos nuevos validados (teléfono solo con dígitos y signos, nivel de una lista, longitudes máximas). 42 pruebas OK (2 nuevas).
- E2E: rellenar y guardar la ficha, notas privadas persistentes, búsqueda «nunez» encuentra «Núñez», filtro por nivel. Sin errores.

## 29/11/2026 · Evolución, paso 4: biblioteca de ejercicios

- Nueva sección **Ejercicios** (menú del entrenador): biblioteca propia con nombre, vídeo, zona, grupos musculares, patrón
  de movimiento, objetivos, material, dificultad, descripción, indicaciones técnicas y errores frecuentes.
- **Búsqueda y filtros** por zona (chips), grupo muscular y objetivo. Cada ejercicio se despliega con su vídeo y sus indicaciones.
- **Importar lo que ya hay:** un botón busca los ejercicios ya puestos en las fichas de los clientes y los pasa a la biblioteca de golpe.
- En la ficha del cliente, **«Desde la biblioteca»** rellena el ejercicio (nombre, vídeo e indicaciones) y solo falta poner series y repeticiones.
  Se puede seguir escribiendo un ejercicio a mano.
- Colección `exerciseLibrary` solo para su entrenador; listas validadas en las reglas. 46 pruebas OK (4 nuevas).
- E2E: importar 2, crear uno completo, filtrar por zona y músculo, añadir desde la ficha. Sin errores.

## 29/11/2026 · Evolución, paso 5: constructor de rutinas

- Nueva sección **Rutinas**: rutinas de clientes y **plantillas** (rutina sin cliente). Una rutina = un documento `programs/{id}`
  con semanas → días → bloques → ejercicios, para gastar una sola lectura al abrirla y una escritura al guardar.
- **Bloques:** ejercicio suelto, superserie, biserie, triserie, serie gigante, circuito, EMOM, AMRAP, calentamiento y vuelta a la calma,
  con vueltas y descanso. Ejercicios numerados A, B1, B2…
- **Parámetros por ejercicio:** series, repeticiones, carga, RIR, RPE, descanso, tempo, duración, distancia, velocidad, método
  (drop set, rest-pause, cluster, pirámide…), indicaciones y notas. Se eligen desde la biblioteca o se escriben a mano.
- **Duplicar** semanas, días, bloques y rutinas; ordenar con flechas; **asignar una copia** a otro cliente; **guardar como plantilla**.
- Se edita en borrador y se guarda con un botón (barra fija «Cambios sin guardar»). Si sales sin guardar, la app avisa.
- **Historial de cambios** (`programChanges`): cada guardado apunta qué cambió («Semana 2 · Día A: Sentadilla (4 × 5 · 105 kg)»).
- **Cliente:** en Hoy ve su rutina activa, la semana que le toca según la fecha de inicio y un botón «Empezar» por día.
  El modo entrenamiento copia el día (con carga, RIR, tempo…) y guarda el título en el historial. Los ejercicios sueltos siguen funcionando.
- La ficha del cliente muestra sus rutinas y permite crear una o asignar una plantilla.
- «Exportar todo» incluye biblioteca, rutinas e historial.
- Arreglos: la animación de entrada dejaba un `transform` que rompía las barras fijas (temporizador de descanso); y al empezar un
  entrenamiento con conexión, la pantalla podía decir «No encontramos este entrenamiento» si la lectura llegaba antes que la escritura.
- Reglas: `programs` (el cliente solo lee sus rutinas activas, no puede cambiarlas) y `programChanges`. 51 pruebas OK (5 nuevas).

## 30/11/2026 · Evolución, paso 6: panel del cliente (RIR real y sensaciones)

- Si el entrenador planifica un ejercicio con RIR, el cliente apunta el **RIR real** de cada serie (0 a 5+); si no, el RPE como antes.
- **Sensaciones del día** al entrenar (opcional): energía, sueño, agujetas y estrés del 1 al 5. Se guardan con la sesión (`wellness`).
- El entrenador las ve en el historial del cliente; lo que conviene vigilar (poca energía o sueño, muchas agujetas o estrés) sale en naranja.
- Al marcar una serie como hecha sin escribir las repeticiones, se apuntan las planificadas si son un número fijo (antes quedaban vacías).
- Reglas: `wellness` validado (cada valor vacío o entero del 1 al 5). 52 pruebas OK (1 nueva). Flujo antiguo sin conexión sigue OK.
- Fase 3 del plan (acceso): ya estaba hecha; las invitaciones de entrenador no se hacen porque la app es solo para Aaron.

## 03/12/2026 · Evolución, paso 7: dashboard del entrenador

- **Resumen:** clientes activos (con invitaciones pendientes), entrenos esta semana (y diferencia con la anterior),
  cuántos clientes han entrenado esta semana y rutinas activas.
- **Necesitan atención:** clientes con 7 días o más sin entrenar, con sensaciones a vigilar en su último entreno
  (poca energía o sueño, muchas agujetas o estrés) o sin rutina activa. Cada aviso lleva a la ficha o a crear la rutina.
  Los clientes dados de alta hace menos de una semana no se marcan todavía.
- **Actividad:** entrenamientos terminados en los últimos 7 días y en las últimas 4 semanas (lunes a domingo).
- **Entrenando ahora** y **Últimos entrenamientos** con series, kilos, observaciones y sensaciones.
- Para no gastar lecturas, el panel solo lee las sesiones de las últimas 4 semanas y calcula todo en el navegador
  (`src/lib/dashboard.ts`). Necesita un índice nuevo de Firestore (`sessions`: trainerId + startedAt) que se crea al publicar;
  tarda unos minutos y, mientras, la actividad puede salir con error.
- 54 pruebas OK (2 nuevas: el cálculo del panel y que la consulta por fechas solo devuelve sesiones propias).

## 03/12/2026 · Tres modalidades, sección Rendimiento y ficha del cliente

- **Registro abierto** (`/registro`): email y contraseña o Google. La primera vez se elige modalidad con tres tarjetas:
  **Entrenamiento independiente**, **Soy entrenador** o **Soy cliente** (pide el código de su entrenador). Se guarda en
  `users/{uid}.role` y no se vuelve a preguntar; cada modalidad entra directa a su panel. Las invitaciones por enlace siguen igual.
- **Independiente:** es «su propio entrenador» (`clients/{uid}` con `trainerId` = su uid). Reutiliza el constructor de rutinas,
  la biblioteca, el modo entrenamiento, el historial y las medidas, sin duplicar código. Menú: Hoy, Rutinas, Ejercicios,
  Rendimiento y Perfil (objetivos, datos y medidas). Ningún entrenador puede ver sus datos.
- **RENDIMIENTO**, sección propia en el menú de las tres modalidades: fuerza, potencia, velocidad, agilidad, resistencia y
  movilidad/estabilidad (28 pruebas). Gráfica de evolución, comparar dos fechas, historial, observaciones y cálculos
  (1RM estimado, potencia de salto, km/h, VO₂máx, asimetría izquierda/derecha). Catálogo en `src/lib/performance.ts`:
  añadir una prueba es añadir una entrada. Los saltos y la velocidad con cámara se han movido aquí.
  El entrenador elige «Yo» o uno de sus clientes. Colección nueva `performanceTests`.
- **Ficha del cliente** (`clientProfiles/{uid}`): la rellena el propio cliente al entrar por primera vez (los clientes que ya
  existían también, con lo que había apuntado el entrenador ya rellenado) y la edita desde su perfil. El entrenador la ve en
  solo lectura; sus notas van aparte en «Observaciones del entrenador». El cliente también puede registrar sus medidas.
- Reglas: modalidades, ficha, rendimiento y medidas del cliente. 62 pruebas OK (8 nuevas). Prueba completa en ordenador y móvil.

## 03/12/2026 · Mi Progreso (seguimiento y gráficas)

- Sección **Progreso** en el menú de las tres modalidades. El entrenador ve «Yo» o elige a un cliente vinculado
  (también desde la ficha del cliente). Pestañas: Resumen · Físico · Entrenamiento · Rendimiento · Objetivos, y periodo
  de 7 días, 30 días, 3 meses, 6 meses, 1 año o todo. Todo se lee en vivo: al registrar algo, las gráficas cambian solas.
- **Resumen:** peso actual (frente al registro anterior), entrenamientos del periodo (frente al anterior), pruebas de
  rendimiento y última evaluación, objetivos activos/completados con su progreso medio, radar y últimas pruebas.
- **Físico:** peso con línea de objetivo, composición corporal (grasa y masa magra con pliegues, y nuevos campos
  opcionales de báscula de bioimpedancia: % de grasa y masa muscular, guardados tal cual), perímetros y comparación
  de dos fechas. Nada se calcula si no hay medición real.
- **Entrenamiento:** entrenos, series, volumen y tiempo por semana o mes; mapa de actividad (días entrenados y de descanso
  desde el primer entreno); fuerza por ejercicio (1RM estimado) y sensaciones. Solo cuentan los entrenos terminados.
- **Rendimiento:** lee las pruebas de RENDIMIENTO (no hay otro registro). Radar de 6 capacidades, comparación de dos
  evaluaciones (inicial, actual, diferencia, % y si mejora según la prueba: en tiempos, bajar es mejorar) y evolución
  de cada prueba, con la potencia estimada en los saltos con peso corporal.
- **Puntuación del radar (0-100):** en cada prueba, último resultado hasta la fecha frente a la mejor marca personal
  (resultado ÷ mejor × 100 si más es mejor; mejor ÷ resultado × 100 si menos es mejor). La capacidad es la media de sus
  pruebas. Sin baremos de población. Sin pruebas: «Sin datos». Valores ≤ 0 no entran. Código: `radarScores` en `src/lib/progress.ts`.
- **Objetivos** (colección nueva `goals`): enlazados a una prueba o a una medida (el valor actual sale del último
  registro) o manuales. Inicial, objetivo, fecha, barra de progreso, completar/reabrir, editar y borrar. Los gestionan la
  propia persona y su entrenador; nadie más los ve.
- Reglas: `goals`, medidas propias del entrenador (`clientId` = su uid) y campos de báscula en `bodyMeasurements`.
- Arreglado: «Exportar todo» fallaba en la modalidad independiente (consultaba como entrenador). Ahora incluye los objetivos.
- En el menú del entrenador y del independiente, «Ejercicios» se abre desde Rutinas para que quepa «Progreso» en el móvil.
- Sin librerías nuevas: las gráficas (líneas, barras, radar y mapa de actividad) son SVG propios.
- 71 pruebas OK (9 nuevas). Prueba completa en el navegador (independiente, entrenador «Yo» y cliente, sin datos, móvil).

## 03/12/2026 · ALM Nutrition, parte 1 (estructura y navegación)

- Propuesta aprobada por Aaron: acento **verde lima solo dentro de ALM Nutrition** (el resto sigue en cobalto) e IA con
  **Firebase AI Logic + Gemini en su nivel gratuito** (Spark, sin Blaze), con consentimiento aparte para Nutri AI.
- Sección **Nutrición** en el menú de las tres modalidades (`/<modalidad>/nutricion`). Apartados: Hoy, Plan, Nutri AI,
  Seguimiento, Compra y Perfil. Mientras no funcionan, cada uno dice «En construcción»: no hay datos ni respuestas simuladas.
- Código en `src/features/nutrition`. La lista de apartados está en `sections.ts` (cada uno marca si ya funciona).
- El lima se aplica con la clase `.theme-nutrition` (en `src/index.css`), que cambia los colores de acento solo dentro
  del módulo. El botón principal usa el nuevo color `on-accent` (blanco sobre cobalto, casi negro sobre lima).
- Menú del móvil con 6 secciones (entrenador e independiente): se ve el nombre de la activa y el resto solo con icono.
- Sin colecciones ni reglas nuevas todavía (llegan en la parte 3). Sin librerías nuevas.

## 03/12/2026 · ALM Nutrition, parte 2 (cuestionario)

- **Consentimiento explícito** para datos de salud antes de guardar nada (`nutritionConsents`, con fecha y versión). Las reglas
  no dejan escribir el cuestionario sin él. Nutri AI pedirá un consentimiento aparte.
- **Cuestionario en 6 apartados** (A Personal, B Objetivos, C Actividad, D Alimentación, E Organización, F Hábitos) con barra de
  progreso. Se guarda al terminar cada apartado (se puede dejar a medias) y luego se edita apartado por apartado desde
  «Mi perfil nutricional». Preguntas que aparecen según las respuestas: peso objetivo, competiciones, gravedad de cada alergia,
  suplementos, avisos ante alergia grave o celiaquía y ante una patología. Edad mínima: 14 años.
- **Alergias, intolerancias, restricciones, alimentos excluidos y alimentos que no gustan** son preguntas y campos distintos.
  Alergias con los 14 alérgenos de la UE y su gravedad.
- **Sin duplicar datos:** peso y altura van a `bodyMeasurements` (una medición nueva solo si cambian; se ven en Progreso).
  Fecha de nacimiento, sexo, deporte, nivel, sueño y actividad diaria se leen y guardan en la ficha que ya existe
  (`clientProfiles` en el cliente; `clients` en el independiente para fecha, sexo y nivel). Lo que no tiene otro sitio va a
  `base` de `nutritionProfiles` (el entrenador, y deporte, sueño y actividad del independiente).
- Colecciones nuevas, todas con el uid como id y solo legibles y escribibles por su dueño: `nutritionConsents`,
  `nutritionProfiles`, `nutritionHealth` (datos sensibles aparte) y `activityCalendars` (semana tipo y competiciones; base del
  futuro Calendario). Lógica en `src/lib/nutrition/`.
- Política de privacidad: apartado ALM Nutrition.
- 77 pruebas OK (6 nuevas). Prueba completa en el navegador: cliente en móvil (cuestionario entero y edición), entrenador en
  ordenador (dejar a medias y continuar) e independiente.

## 03/12/2026 · ALM Nutrition, parte 3 (permisos, retirar consentimiento y borrar)

- **Compartir con el entrenador (solo clientes):** en «Mi perfil nutricional» → Privacidad, dos interruptores separados:
  «Cuestionario y semana de entrenos» y «Alergias y datos de salud». Por defecto no se comparte nada. Se guarda en
  `nutritionShares/{uid}` (entrenador, dos sí/no y fecha). Si los dos están apagados, el permiso se borra.
- **El entrenador solo lee lo compartido:** tarjeta «Nutrición» en la ficha del cliente, en solo lectura. Las reglas lo
  comprueban en el servidor: tiene que ser su entrenador, el cliente tiene que estar activo y el permiso tiene que ser para
  él. Si el cliente se da de baja o cambia de entrenador, el anterior deja de ver nada. Nunca puede escribir.
- **Retirar consentimiento y borrar:** borra de una vez cuestionario, salud, semana de entrenos, permisos y consentimiento.
  Peso y altura se quedan en Medidas (son parte del progreso). Tras borrar, no se puede guardar nada sin volver a aceptar.
- El independiente y el entrenador no tienen nada que compartir: solo ven la opción de borrar.
- 81 pruebas OK (4 nuevas). Prueba en el navegador: cliente comparte por partes, entrenador ve solo eso, cliente borra y
  el entrenador deja de verlo.

## 04/12/2026 · ALM Nutrition, parte 4 (cálculos, tabla de alimentos y plan)

- **Tabla de alimentos** (`src/lib/nutrition/foods.ts`): 190 alimentos habituales con kcal, proteínas, hidratos, grasas y
  fibra por 100 g, sacados de USDA SR28 (dominio público; cada fila lleva su número NDB), categoría de la compra, los
  alérgenos de la UE que contiene y una ración casera («1 huevo = 50 g»). Va dentro de la app: no gasta lecturas.
- **Filtro de seguridad** (`diet.ts`): alergias, celiaquía, gluten, lactosa, restricciones (vegana, vegetariana, halal…) y
  alimentos excluidos ocultan el alimento en el buscador, en los cambios y antes de guardar. Lo que no gusta solo avisa.
  Fructosa, sorbitol e histamina no se filtran solas. Productos envasados: aviso de revisar la etiqueta.
- **Estimaciones** (`targets.ts`): Mifflin-St Jeor (o Cunningham si hay masa magra medida), actividad diaria, gasto del
  entreno por METs y objetivo; hidratos por kg según el tipo de día (3 a 9 g/kg), proteínas 1,6-2 g/kg, grasas 20-35 % y
  agua. Siempre «orientativas», sin bajar del gasto en reposo y sin déficit en menores de 18.
- **Plan** (`nutritionPlans/{uid}`, un documento por persona): semana de 7 días con las comidas de su cuestionario,
  alimentos en gramos, barras contra el objetivo del tipo de día, cambiar un alimento por un equivalente (misma familia,
  misma cantidad de su nutriente principal), copiar un día a otros, notas de preparación y guardado automático.
- **Hoy**: tipo de día (o competición), estimación del día, comidas de hoy y aviso si se compite mañana.
- **Compartir**: tercer interruptor «Plan de comidas»; el entrenador lo ve en solo lectura. Borrar datos también borra el plan.
- **Nutri AI para el plan** (`src/lib/ai.ts`, `aiPlan.ts`): Firebase AI Logic con la Gemini Developer API gratuita
  (modelo `gemini-3.5-flash-lite`) y App Check con reCAPTCHA Enterprise (clave de sitio en `.env.production`). Los SDK se
  cargan solo al usar la IA. Consentimiento propio (`aiAt`/`aiVersion` en `nutritionConsents`, versión `nutri-ai-v1`).
  A la IA solo se envían objetivos, tipo y estimación de cada día, comidas, preferencias, gustos y la lista de alimentos
  permitidos: nada de nombre, email, edad, peso ni datos de salud. La respuesta se limpia (solo ids permitidos), las
  cantidades se ajustan a la energía del día (±25 %) y se guarda con las mismas comprobaciones que un plan a mano.
  «Generar mi semana» (3 al día) y «Otra propuesta con IA» por comida (10 al día), contados en `aiUsage/{uid}`.
  En el emulador la IA no se ofrece; se prueba en producción tras publicar.
- 97 pruebas OK (12 de cálculo e IA en `tests/nutrition.test.ts`, 3 de reglas del plan y 1 de consentimiento y uso de la IA).

## 04/12/2026 · ALM Nutrition, parte 5 (chat Nutri AI)

- **Chat** (`src/features/nutrition/chat/ChatPage.tsx`, `src/lib/nutrition/aiChat.ts`): apartado «Nutri AI». Preguntas de
  alimentación deportiva con el mismo contexto mínimo que el plan, más el plan actual, si compite en los próximos 7 días
  (sin el nombre), los últimos 10 mensajes y la pregunta. Respuestas breves en español.
- **Límites en el mensaje a la IA**: solo nutrición deportiva; no diagnostica, no interpreta síntomas ni analíticas, no
  recomienda medicamentos; deriva a dietista-nutricionista o médico cuando hace falta; suplementos solo con evidencia y
  consultando a un profesional; nada de dietas muy bajas en calorías ni ayunos extremos; sugiere solo alimentos permitidos.
- **Cambios en el plan con confirmación**: la IA puede proponer cambiar UNA comida. La app la limpia (solo ids permitidos,
  comida que existe), enseña la propuesta con sus macros frente a la actual, y solo con «Aplicar al plan» se guarda (con
  las mismas comprobaciones que un plan a mano).
- **Aviso de seguridad**: la IA no conoce alergias ni restricciones, así que la app revisa su texto y avisa si menciona
  algo que puede no encajar («Ojo: menciona «yogur»…»). Si la persona indicó una patología, aviso fijo de consultar a su
  profesional.
- **Datos**: `nutritionChats/{uid}` (últimos 40 mensajes; solo su dueño, nunca el entrenador). «Borrar conversación».
  Retirar el permiso de Nutri AI o borrar los datos de nutrición la borra. 20 mensajes al día (`aiUsage.chats`).
- **Consentimiento v2** (`nutri-ai-v2`): el texto explica que en el chat se envía lo que escribas y el plan; quien activó
  la v1 lo vuelve a aceptar. Política de privacidad ampliada con Nutri AI.
- La IA tiene un tope de espera de 90 s con mensaje claro (antes podía quedarse esperando si App Check no cargaba).
- 101 pruebas OK (3 nuevas de chat en `tests/nutrition.test.ts`, 1 de reglas del chat). Capturas con una conversación
  de prueba escrita a mano y marcada «[PRUEBA]» (en el emulador no hay IA).

## 04/12/2026 · ALM Nutrition, partes 6, 7 y 8 (seguimiento, lista de la compra e integración)

- **Mi seguimiento** (`tracking/TrackingPage.tsx`, `src/lib/nutrition/tracking.ts`): un documento por día en
  `nutritionLogs/{uid}/days/{AAAA-MM-DD}` con cumplimiento del plan (0/25/50/75/100 %), agua (vasos de 250 ml, con el
  objetivo orientativo del tipo de día), hambre, saciedad y digestión (1-5) y notas. Se guarda solo. Se puede ir a días
  anteriores (hasta 60). Resumen de 7 días con tendencia frente a la semana anterior y barras de 14 días.
- **Peso sin duplicar**: se lee de `bodyMeasurements` y «Apuntar» crea una medida ahí (la misma que ve Progreso). Gráfica
  de 6 meses con el peso objetivo del cuestionario.
- **Lista de la compra** (`shopping/ShoppingPage.tsx`, `shopping.ts`, `shoppingLists/{uid}`): suma los gramos del plan en
  los días elegidos (toda la semana, de hoy al domingo o a mano), con raciones caseras («≈ 5 huevos»), agrupada por
  secciones del súper. Marcar, editar, quitar, añadir a mano, quitar lo comprado, compartir/copiar como texto. Al rehacerla
  se conservan lo añadido a mano y lo ya marcado. Solo la ve su dueño.
- **Integración**: «Hoy» muestra el registro del día (agua y cumplimiento) y accesos a Seguimiento y Nutri AI; cuarto
  interruptor para compartir «Mi seguimiento» con el entrenador, que ve el resumen en la ficha del cliente; «Descargar mis
  datos» y la copia del entrenador incluyen ahora toda su nutrición; borrar los datos de nutrición borra también el
  seguimiento y la lista; política de privacidad actualizada. Todos los apartados de ALM Nutrition funcionan.
- 105 pruebas OK (2 de cálculo nuevas y 2 de reglas). Capturas con días y pesos de prueba en el emulador.

## 04/12/2026 · Calendario y Rendimiento en rojo

- **Rendimiento en rojo músculo**: clase `.theme-performance` (texto #F04A4F, rellenos #D62839 con texto blanco, contraste
  AA) solo en la sección Rendimiento y en la pestaña Rendimiento de Progreso. El resto sigue en cobalto y Nutrición en lima.
- **Calendario** (`src/features/calendar/`, `src/lib/calendar.ts`), en el menú del cliente y del independiente, y desde la
  ficha del cliente para el entrenador (solo lectura). Mes de lunes a domingo con el tipo de día, entrenos terminados
  (`sessions`), competiciones y la semana de la rutina activa que toca (por su fecha de inicio). Al elegir un día: rutina de
  esa semana, entrenos hechos y competición. Se añaden y quitan competiciones y se cambia la semana tipo; lista de próximas.
- **Sin duplicar**: semana tipo y competiciones siguen en `activityCalendars/{uid}`, las mismas que usa Nutrición.
- **Cambio de permisos (pendiente de confirmar por Aaron)**: el calendario ya no necesita el consentimiento de Nutrición, no
  se borra al retirarlo, y el entrenador de un cliente activo lo ve en solo lectura. Política de privacidad actualizada.
  Si en el cuestionario dijo que no compite pero apunta competiciones en el calendario, se conservan.
- 108 pruebas OK (2 de calendario y 1 de reglas nuevas; 2 de reglas ajustadas al cambio de permisos).
- **Entrenos con el equipo**: en la semana tipo cada día de entreno puede marcarse «Con el equipo» (`week[i].team`); sale
  cada semana en el calendario con su icono (salvo si ese día hay competición) y el entrenador lo ve en la semana tipo.
- **Importar partidos** (`src/lib/calendarImport.ts`): desde un archivo .ics o pegando una lista copiada de la web de la
  federación (fecha, hora opcional y nombre por línea). Todo en el navegador, sin servidor. Solo añade partidos futuros, no
  pisa días que ya tenían competición y respeta el tope. Las competiciones guardan la hora (`time` HH:MM) si se conoce.
- **FCF y federaciones**: no tienen un servicio público para leer su calendario; conectarse solo exigiría un servidor que
  copie su web (Cloud Functions, plan Blaze) y se rompería al cambiar su web. Por eso se importa a mano.
- Tope de competiciones subido de 30 a 60 (una temporada entera de liga), también en las reglas.
- 112 pruebas OK (4 de importación y equipo, 1 de reglas ampliada).

## 06/12/2026 · Rendimiento en rojo en el menú e Informes

- **Rendimiento en rojo también en el menú**: el botón del menú (móvil y ordenador) usa el color de su sección al estar
  dentro (`NavItem.theme`): Rendimiento en rojo y Nutrición en lima. También la tarjeta de Rendimiento de la ficha.
- **Informes** (pestaña «Informe» de Mi Progreso, y tarjeta «Informe» en la ficha del cliente para el entrenador):
  - Hoja del periodo elegido (7 días a todo): entrenos (número, semanas con entreno, tiempo, series, volumen y comparación
    con el periodo anterior), fuerza de los ejercicios más trabajados (1RM estimado), bienestar medio, composición corporal,
    pruebas de rendimiento (del último dato anterior al periodo al último dentro), objetivos y notas.
  - «Guardar en PDF o imprimir» usa la impresión del navegador (A4, solo la hoja, fondo blanco): sin servidor ni coste.
    Las notas no se guardan en la app.
  - CSV para Excel (separador «;», coma decimal y acentos) de entrenamientos (una fila por serie), medidas y rendimiento.
  - Lógica en `src/lib/report.ts`, pantalla en `src/features/progress/ReportTab.tsx`. Sin colecciones ni reglas nuevas.
- 117 pruebas OK (5 nuevas de informes).

## 06/12/2026 · Pruebas finales

- Recorrido de 72 pantallas (3 roles, móvil y ordenador) con la versión compilada contra el emulador, guardas de rutas,
  y prueba sin conexión con la PWA. Sin fallos. Detalle y lista de comprobaciones en la app publicada en
  `docs/PRUEBAS-FINALES.md`.

## 06/12/2026 · Logros y rachas (gamificación)

- Pestaña **Logros** en Mi Progreso (también la ve el entrenador de cada cliente): 24 medallas bronce, plata y oro en
  constancia (entrenos, semanas seguidas), fuerza (volumen levantado, récords batidos), rendimiento (evaluaciones y
  mejoras), seguimiento físico (mediciones) y objetivos conseguidos; racha actual y mejor racha; récords personales por
  ejercicio (1RM estimado) con «Nuevo» si se batió en los últimos 30 días.
- Tarjeta en **Hoy** con la racha y el récord nuevo o el próximo logro; lleva a Logros.
- Todo se calcula en el navegador con los datos que ya existen (`src/lib/achievements.ts`): sin colecciones ni reglas nuevas.
- 121 pruebas OK (4 nuevas de logros).

## 06/12/2026 · Restaurar copia y fotos de progreso

- **Restaurar una copia** (Panel del entrenador y Perfil de la persona independiente): elige un archivo de «Exportar todo»
  de la misma cuenta, enseña qué se añadiría y solo escribe al confirmar. **Solo añade lo que falta**: nunca cambia ni
  borra nada. Restaura biblioteca, rutinas, ejercicios de clientes, medidas, pruebas de rendimiento, objetivos y notas
  privadas. No restaura entrenamientos hechos ni saltos/velocidad con cámara (las reglas solo dejan crearlos en el
  momento), nutrición, clientes ni invitaciones. Lo de clientes ya no vinculados se descarta. `src/lib/restore.ts`.
- **Fotos de progreso** (pestaña «Fotos» de Mi Progreso): hacer o elegir foto, fecha, postura, nota, galería por fecha y
  comparador antes/después de la misma postura.
  - Gratis en Spark: Cloud Storage exige Blaze, así que cada foto se reduce en el móvil (JPEG, 1080 px, < 550 KB, sin
    datos EXIF como el GPS) y se guarda en Firestore en dos colecciones: `progressPhotos` (datos) y
    `progressPhotoImages` (imagen, solo se descarga al verla). Cuenta para la cuota gratuita de 1 GB de Firestore
    (unas 2.000-4.000 fotos en total).
  - Privadas por defecto: el cliente decide foto a foto si la ve su entrenador (y puede dejar de compartirla). El
    entrenador solo ve las compartidas y pierde el acceso si el cliente se desactiva. Solo el dueño sube y borra.
  - Consentimiento al subir, sección en Privacidad y fotos incluidas en «Exportar todo».
- 126 pruebas OK (5 nuevas: restaurar, reglas de fotos y compresión). Capturas en `capturas/fotos-copia/`.

## 06/12/2026 · Mensajes y check-in semanal

- **Mensajes** entre el entrenador y cada cliente (tarjeta «Mensajes y check-in» en la ficha del cliente; para el
  cliente, tarjeta «Tu entrenador» en Hoy → `/cliente/entrenador`). En vivo, con avisos de mensajes sin leer. Si el
  cliente está desactivado se pueden leer pero no enviar. Quien escribe un mensaje lo puede borrar; no se editan.
- **Check-in semanal**: el cliente valora del 1 al 5 energía, descanso, estrés, molestias y cumplimiento de entrenos y
  alimentación, con peso y comentario opcionales (uno por semana, lo puede cambiar). El entrenador lo lee y responde.
- **Panel del entrenador**: nueva tarjeta con quién le ha escrito y qué check-ins faltan por responder.
- Colecciones nuevas `messages`, `messageReads` y `checkins` con sus reglas e índices (se crean al publicar con
  `npm run publicar`; Firebase puede tardar unos minutos en activarlos). Incluidas en «Exportar todo» y en la
  descarga de datos del cliente; sección nueva en Privacidad. Sin coste: Firestore del plan gratuito.
- La persona independiente no lo tiene (no tiene entrenador).
- 129 pruebas OK (3 nuevas). Capturas en `capturas/mensajes-checkin/`.

## 06/12/2026 · Mejoras tras la revisión crítica

Revisión completa en `/mnt/project-files/app-entrenamiento/revision-critica.md`. Aaron pidió arreglar lo que no sirve y trabajar la app en profundidad.

- **Historial por ejercicio real**: «A. Sentadilla», «B. Sentadilla» y «Sentadilla» suman en la misma gráfica, récords y logros.
- **Al entrenar**: la última vez de cada ejercicio, sugerencia de carga explicada (doble progresión con RIR) y el peso mandado en gris, que se apunta solo al marcar la serie.
- **Esfuerzo de la sesión (1-10)** al terminar → **carga semanal** (Foster) en Progreso > Entrenamiento, comparada con las 3 semanas anteriores y con los partidos de los próximos 7 días.
- **Corregir o borrar entrenos terminados**: entrenador siempre, cliente 7 días, independiente siempre (reglas probadas).
- **Planificado frente a hecho**: diferencias con el plan en cada entreno y aviso en «Necesitan atención».
- **«Hoy toca»**: el siguiente día de la rutina sin hacer esta semana, con su botón.
- Fuera el radar 0-100 (casi siempre 100) → «Qué ha mejorado» y Récords de fuerza. Fuera los logros de toneladas y de nº de evaluaciones → «entrenos completos».
- Móvil: se ven los nombres de todas las secciones; el perfil se abre desde el avatar.
- Ocultos con interruptor (`src/lib/features.ts`, sin borrar datos): chat Nutri AI, plan con IA y lista de la compra.
- Velocidad de la barra por vídeo marcada «En pruebas» hasta validarla con vídeos reales.
- **Un solo entrenador** (`settings/owner`): el primero es el dueño; nadie más puede elegir «Soy entrenador».

### 07/12/2026 · Segunda ronda

- Rendimiento en un solo sitio: «Comparar evaluaciones» y «Qué ha mejorado» pasan de Progreso a la sección Rendimiento.
- Récords nuevos al terminar un entreno (1RM estimado frente al mejor anterior), en «Hoy».
- Entrenos olvidados (más de 12 h): guardar como está o descartar desde «Hoy».
- Semana completa: botón para adelantar el primer día de la semana siguiente.
- Superseries y circuitos (A1, A2…): sin descanso entre ejercicios del bloque.
- Ejercicios por tiempo o distancia: se apuntan segundos o metros (no cuentan como repeticiones ni para la fuerza).
- «Ejercicios» de la ficha pasa a «Ejercicios sueltos» (lo planificado va en Rutinas).

### 07/12 · Temporizador de descanso tras cada serie

- Al marcar una serie como hecha salta siempre la cuenta atrás. Usa el descanso de la rutina; si la rutina no lo indica, usa el último que el cliente eligió en ese móvil (90 s la primera vez).
- Pita 3 s antes y al acabar (sonido generado por el navegador, sin archivos) y vibra. Barra de progreso, −15/+15, botones 1:00/1:30/2:00/3:00 y «Siguiente: ejercicio · serie X de Y».
- No salta entre ejercicios de una superserie (A1, A2…) ni tras la última serie del entreno. Se cierra solo 20 s después de terminar.
- Código: src/lib/rest.ts, src/lib/restSound.ts, src/features/workout/RestTimer.tsx. Pruebas: tests/rest.test.ts.
- La pantalla se queda encendida durante el entreno (Wake Lock, si el navegador lo permite) y el descanso en marcha sigue si se cierra o recarga la app (se guarda en el móvil).

### 07/12 · Fotos: más espacio

- Las fotos se comprimen hasta ~350 KB (antes ~550 KB): caben casi el doble en el 1 GiB gratis.
- Máximo 60 fotos por persona; al llegar se pide borrar alguna antigua.

### 07/12 · Calentamiento y discos

- En cada ejercicio con kg (no por tiempo ni distancia) con carga mayor que la barra, botón «Calentamiento y discos»: series de aproximación (barra × 10, 40 % × 5, 60 % × 3, 80 % × 2, redondeadas a 2,5 kg) y qué discos poner por lado con barra de 20 kg. Código: src/lib/plates.ts, PlatesPanel.tsx; pruebas: tests/plates.test.ts.
- Récord en directo: al marcar una serie que supera el mejor 1RM estimado anterior del ejercicio sale «¡Nuevo récord en este ejercicio!» bajo la serie (lastTime.ts: bestE1rmByExercise, isRecordSet).
- Panel del entrenador: nuevo aviso en «Necesitan atención» cuando la carga semanal (esfuerzo × minutos) de un cliente supera en un 50 % o más la media de sus 3 semanas anteriores (riesgo de sobrecarga).
- Panel del entrenador: aviso «La rutina X terminó hace N días: prepara la siguiente» cuando una rutina activa ya pasó su última semana (antes el cliente repetía la última semana sin que nadie se enterase). programs.ts: daysSinceProgramEnd.
- Hoy (cliente e independiente): aviso cuando su rutina ya terminó (repite la última semana hasta que haya una nueva).
