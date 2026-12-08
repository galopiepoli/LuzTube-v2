# LuzTube v2

Reproductor familiar de videos de YouTube para Android, Windows y macOS. La interfaz, los perfiles, los controles parentales y la contraseña se guardan en el dispositivo. Las apps arrancan por sí solas y consultan YouTube por internet cuando hace falta.

LuzTube v2 continúa el proyecto original. Los paquetes de esta publicación usan la compilación interna 6.0.0. [Proyecto original](https://github.com/galopiepoli/LuzTube)

[Descargar LuzTube v2](https://github.com/galopiepoli/LuzTube-v2/releases/latest)

## Filosofía del proyecto

LuzTube parte de una idea sencilla. Las madres, los padres y quienes cuidan a los chicos deciden qué contenido pueden ver. La familia elige los canales y videos permitidos y define sus propios filtros y límites. YouTube aporta el catálogo y el reproductor. El feed de LuzTube se arma con la selección de la familia, sin depender de las recomendaciones de YouTube.

La personalización también hace que usar la app sea más divertido. Podés elegir cómo se organiza el feed y cambiar temas, colores, fondos y tipografías. Así, los chicos pueden darle su estilo a la app mientras los adultos administran las reglas de contenido desde un panel protegido.

## Abrir e instalar

| Plataforma | Archivo | Cómo abrirlo |
| --- | --- | --- |
| Android 8 o posterior | APK | Instalalo en el dispositivo y mantené actualizado Android System WebView. La compilación de prueba usa una firma de depuración. |
| Windows de 64 bits | EXE portátil | Abrí el EXE. Si descargaste el ZIP con la versión desempaquetada, extraé toda la carpeta antes de abrir `LuzTube.exe`. |
| macOS | ZIP con `LuzTube.app` | Elegí Apple Silicon (arm64) o Intel (x64), extraé el ZIP y mové la app a Aplicaciones. |

Las compilaciones de escritorio de prueba se distribuyen sin firma comercial. Para distribuirlas públicamente, firmá Windows y firmá y notarizá macOS con certificados de distribución. El flujo de GitHub Actions **Compilar apps** genera los paquetes de prueba.

El APK público es genérico. Cada instalación configura su propia clave de YouTube.

En el primer arranque, creá una contraseña de administrador de al menos 12 caracteres y un perfil. Abrí **Panel Admin → Conexión YouTube** y guardá una clave de YouTube Data API v3. Podés crearla en Google Cloud Console y restringirla a esa API. Revisá los canales en **Panel Admin → Whitelist**. YouTube decide qué videos permiten reproducción embebida. Los videos con restricciones y los bloqueos de la API pueden impedir la reproducción.

## Controles parentales

En **Panel Admin → Control parental** podés configurar ocho reglas por dispositivo.

1. Desactivar la búsqueda de videos.
2. Limitar las aperturas de videos por día entre todos los perfiles. Cada apertura autorizada consume un cupo, aunque el video quede pausado o YouTube falle. El cupo se reinicia a medianoche local.
3. Limitar la reproducción a un horario local. El horario puede cruzar medianoche.
4. Elegir los días de la semana permitidos. En un horario que cruza medianoche se aplica el día de calendario de cada momento.
5. Limitar la duración de cada video.
6. Bloquear palabras y frases en títulos o descripciones. La comparación ignora mayúsculas y acentos.
7. Requerir aprobación individual por ID de video dentro de los canales habilitados.
8. Bloquear directos y estrenos pendientes.

LuzTube verifica el video y su canal al abrirlo desde cualquier sección, incluyendo favoritos e historial. Si los metadatos requeridos no están disponibles, bloquea la apertura. El reproductor usa botones propios, aísla el iframe y bloquea la navegación externa; YouTube controla el contenido que entrega dentro de sus videos. El interruptor anterior de Shorts controla la sección de Shorts, ya que la API de YouTube no identifica de forma fiable todos los Shorts.

## Cuenta de administrador y datos

La cuenta local usa PBKDF2-SHA-256 con 600 000 iteraciones y un salt aleatorio. Cinco intentos fallidos bloquean el acceso durante cinco minutos, incluso si se reinicia la app. La sesión expira tras cinco minutos sin actividad, al salir del panel o al cambiar la contraseña. La administración de reglas, canales, perfiles y conexión con YouTube requiere iniciar sesión.

Los controles protegen el uso dentro de LuzTube. El reproductor usa la inserción oficial de YouTube y necesita conexión para consultar el catálogo y reproducir contenido. Las cuentas con permiso para desinstalar la app, borrar sus datos, editar el almacenamiento o cambiar la hora del sistema deben gestionarse desde el sistema operativo. Guardá la contraseña en un lugar seguro. La recuperación local implica borrar los datos de la app y configurar una contraseña nueva.

Para migrar desde la edición con servidor, conservá una copia del antiguo `data.json` y probá importarla en **Panel Admin → Configuración → Datos**. La importación reconoce la lista de canales, la configuración y los perfiles guardados en JSON. Volvé a configurar la clave de YouTube y la contraseña en la app nueva. Los archivos que estaban solo en el IndexedDB del navegador anterior, como fotos, fondos y fuentes, se vuelven a cargar desde el dispositivo.

## Compilar

Para desarrollar necesitás Node.js 24. Para el APK, también JDK 17, Gradle 8.13 y Android SDK 35 con Build Tools 35.0.0.

```sh
npm ci
npm test
npm start
```

```sh
npm run package:win            # En Windows
npm run package:mac -- --x64 --arm64   # En macOS
npm run build
gradle -p android assembleDebug
```

Para un APK de distribución, ejecutá `gradle -p android assembleRelease` con `LUZTUBE_KEYSTORE` (ruta absoluta), `LUZTUBE_STORE_PASSWORD`, `LUZTUBE_KEY_ALIAS` y `LUZTUBE_KEY_PASSWORD` en el entorno de compilación.
