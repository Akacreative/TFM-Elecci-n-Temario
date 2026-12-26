# Firebase: autenticación y espacio del equipo

La app usa Firebase Authentication y Cloud Firestore para los tres miembros.
Las propuestas, favoritas, vetos, puntuaciones, progreso y el peso compartido
`g` se guardan en Firestore; no se usa `localStorage` para el estado del equipo.

## Configuración

1. Crea un proyecto en [Firebase Console](https://console.firebase.google.com/).
2. En **Authentication → Sign-in method**, habilita **Email/Password**. Google
   es opcional; si se habilita, configura también los dominios autorizados.
3. Crea una base de datos de **Cloud Firestore**.
4. Publica el contenido de [`../firestore.rules`](../firestore.rules) en
   **Firestore → Rules**.
5. Crea `settings/memberSignup` en Firestore, con los campos string
   `aimaneEmail`, `stalinEmail` y `joseEmail`, con direcciones autorizadas en
   minúsculas.
6. Registra una aplicación web en Firebase. Configura
   `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`,
   `VITE_FIREBASE_PROJECT_ID` y `VITE_FIREBASE_APP_ID` en Vercel.
7. Añade el dominio de Vercel en **Authentication → Settings → Authorized
   domains** y vuelve a desplegar la aplicación.
8. Para el chat de ideas, configura `GEMINI_API_KEY` como variable privada de
   entorno en Vercel.

Cada miembro debe registrarse con el correo autorizado, verificarlo y volver a
iniciar sesión. El perfil propio se asigna a partir del correo verificado.
Firestore crea el espacio compartido al entrar el primer miembro autorizado.

## Privacidad de la decisión

Las reglas solo permiten leer y escribir el documento de favoritas y
puntuaciones propio mientras la fase correspondiente siga abierta. Las
favoritas se habilitan para calcular el corte cuando los tres han confirmado
la fase 1; las puntuaciones individuales solo se leen tras las tres
confirmaciones finales. El progreso compartido muestra únicamente pendiente,
votando o confirmado.

Si cambias las reglas, vuelve a publicarlas en Firebase. No publiques claves
de cuenta de servicio ni credenciales privadas en el frontend.

## Uso de la app

Cada persona puede elegir entre decisión directa o comparación puntuable,
conservar entre 1 y 18 ideas en su orden de preferencia y añadir un veto con
motivo. El recorrido interactivo explica con ejemplos las ideas conservadas.
Quien elija decisión directa confirma sin puntuar; quien prefiera comparar
puntúa Interés y Confianza para cada propuesta del corte. Las propuestas fuera
de ronda permanecen en el catálogo y se pueden rescatar. Al confirmar los tres
miembros, se muestra el
resultado y se puede copiar un resumen de texto plano para el tutor. También se
puede generar y descargar una presentación PDF visual en el dispositivo, sin
correo ni permisos de Google. Después de las tres confirmaciones aparece el
dashboard con los votos individuales; desde ahí se puede descargar una tabla
CSV compatible con Excel y pedir a la IA una recomendación basada en las
puntuaciones del equipo. La exportación personal también genera una tabla CSV
con una fila por propuesta, no un archivo JSON. Para habilitar los límites
configurables y el modo de decisión directa, publica la versión actualizada de
[`../firestore.rules`](../firestore.rules) en **Firestore → Rules** antes de
desplegar la aplicación.
