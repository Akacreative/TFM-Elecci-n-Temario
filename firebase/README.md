# Firebase Auth y votos compartidos

La app permite que cada miembro se registre desde la página con correo y
contraseña. Firebase envía un correo de verificación; el perfil se asigna
automáticamente según el correo autorizado. No hay que crear cuentas en Firebase
Console ni enviar invitaciones.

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

Las reglas solo permiten crear el perfil propio si el correo está verificado y
coincide con la lista de `settings/memberSignup`. Los miembros pueden leer los
votos del equipo y escribir únicamente los del perfil que les corresponde.
Los votos se sincronizan en tiempo real. Las propuestas personalizadas y los
pesos siguen siendo locales a cada navegador.

Las recomendaciones individuales y de consenso solo consideran votos completos,
confirmados y no estimados. El consenso maximiza la menor puntuación individual;
desempata por media y ranking MCDA.

La API key web de Firebase es pública; no uses una clave de cuenta de servicio
en el frontend.
