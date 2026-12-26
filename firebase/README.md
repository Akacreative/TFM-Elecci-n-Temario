# Firebase Auth y espacio compartido

La app permite que cada miembro se registre desde la página con correo y
contraseña. Firebase envía un correo de verificación; el perfil se asigna
automáticamente según el correo autorizado. No hay que crear cuentas en Firebase
Console ni enviar invitaciones. Los votos, las propuestas del catálogo y los
ajustes de ponderación se comparten entre los tres miembros en tiempo real.

## Preparar Firebase

1. Crea un proyecto en [Firebase Console](https://console.firebase.google.com/).
2. En **Authentication → Sign-in method**, habilita **Email/Password**. Si
   también quieres que entren con Google, habilita el proveedor **Google** y
   selecciona el correo de asistencia del proyecto.
3. Crea una base de datos de **Cloud Firestore**.
4. En **Firestore → Rules**, publica el contenido de [`../firestore.rules`](../firestore.rules).
5. En **Firestore → Data**, crea el documento `settings/memberSignup`:
   - Colección: `settings`
   - ID del documento: `memberSignup`
   - Añade estos campos, todos de tipo **string**, con las direcciones en
     minúsculas:
     - `aimaneEmail`: correo de Aimane
     - `stalinEmail`: correo de Stalin
     - `joseEmail`: correo de José

   No crees usuarios ni documentos `memberProfiles`: se crean/asignan cuando cada
   persona se registra con su correo autorizado, verifica el mensaje recibido y
   vuelve a iniciar sesión.
6. Registra una aplicación web en la configuración del proyecto y copia
   `apiKey`, `authDomain`, `projectId` y `appId`. Configúralos como
   `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`,
   `VITE_FIREBASE_PROJECT_ID` y `VITE_FIREBASE_APP_ID` en Vercel.
7. En **Authentication → Settings → Authorized domains**, añade el dominio de
   Vercel de la aplicación. Después de configurar las variables, vuelve a
   desplegar.
8. Para el chat de ideas, añade `GEMINI_API_KEY` como variable de entorno
   privada del proyecto en Vercel.
9. Para crear y exportar presentaciones, habilita **Google Slides API** y
   **Google Drive API** en Google Cloud asociado al proyecto. La aplicación
   solicita permiso al usuario que crea la presentación. Para enviar el archivo
   por correo, habilita además **Gmail API**; el usuario autoriza ese permiso al
   pulsar «Crear y enviar». La presentación se adjunta como PowerPoint (`.pptx`)
   a la dirección que introduzca el usuario; descargarla no requiere Gmail.
   Configura también la pantalla de consentimiento OAuth de Google y, si la app
   permanece en modo de pruebas, añade como testers los correos de quienes la
   usarán. La autorización puede mostrar una advertencia de Google mientras la
   aplicación no esté verificada para esos permisos.

Las reglas solo permiten crear el perfil propio si el correo está verificado y
coincide con la lista de `settings/memberSignup`. Los miembros pueden leer los
votos del equipo y escribir únicamente los del perfil que les corresponde.
Los cambios de votos, propuestas, pesos y ajuste z-score se sincronizan en tiempo
real. El documento `sharedWorkspace/current` se crea automáticamente al entrar
el primer miembro autorizado; no hace falta crearlo manualmente.

La pestaña **Preselección** guarda en tiempo real el estado de cada miembro
(`Me atrae`, `Neutral`, `Descartada` y hasta dos favoritas); no altera el ranking
MCDA. Para el chatbot y las preselecciones hay que publicar las reglas vigentes
de `firestore.rules` en Firestore → Rules.

El chat de ideas está disponible desde Preselección; las propuestas generadas
solo pasan al catálogo cuando un miembro pulsa «Revisado: añadir al catálogo».
El botón **Presentación** crea un Google Slides en Drive, con secciones de
resumen, pregunta, datos, método, reparto y límites para cada propuesta
seleccionada. Se puede abrir el original, descargarlo como `.pptx` o enviarlo
como adjunto a una dirección de correo introducida en el momento del envío.

Las recomendaciones individuales y de consenso solo consideran votos completos,
confirmados y no estimados. El consenso maximiza la menor puntuación individual;
desempata por media y ranking MCDA. Las propuestas añadidas por el equipo también
se incluyen en la comparación una vez que tienen votos válidos.

La API key web de Firebase es pública; no uses una clave de cuenta de servicio
en el frontend.
