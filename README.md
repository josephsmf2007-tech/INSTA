# VistaBox — Proyecto Android TV (com.vistabox.tv)

Motor seleccionado: **Android System WebView**
Android mínimo: **API 25**
Inicio automático: **Reels**

## Cómo compilar el APK

1. Abre **Android Studio** y elige *Open* sobre esta carpeta (o crea un proyecto *Empty Views Activity* para TV y reemplaza estos archivos respetando sus rutas).
2. Espera a que Gradle sincronice las dependencias.
3. Añade un banner horizontal en `app/src/main/res/drawable/tv_banner.png` (320×180 px) y tu ícono `ic_launcher`.
4. Ve a **Build → Build Bundle(s) / APK(s) → Build APK(s)**.

## Cómo instalar en tu TV Box (ADB por red)

1. En tu TV Box activa **Opciones de desarrollador** y **Depuración por red / ADB**.
2. En tu PC ejecuta:
```bash
adb connect IP_DE_TU_TVBOX:5555
adb install -r app/build/outputs/apk/debug/app-debug.apk
```

## Consejos de primer inicio de sesión

- Si tu TV Box permite conectar un **mouse USB o app de control remoto con teclado** (ej. Google TV), úsalo una sola vez para iniciar sesión y aprobar 2FA.
- Una vez dentro, las cookies quedan guardadas para no volver a escribir tu contraseña.
- Si estás usando WebView y los botones pequeños no responden al D-pad, pulsa el botón **Menú** del control remoto para alternar el **cursor virtual**.
