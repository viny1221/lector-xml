# Lector XML

Lee archivos XML en el navegador y consulta sus etiquetas, atributos y contenido. El archivo se procesa en el dispositivo.

- [Abrir el lector web privado](https://lector-xml-viny1221.onrender.com/). Usa el usuario `lector` y la contraseña del servicio en [Render](https://dashboard.render.com/web/srv-dc87j6qjnfac73e2kl5g/env).
- [Descargar APK para Android 8 o posterior](docs/descargas/LectorXML-1.5.apk)
- [Descargar proyecto para Android Studio](docs/descargas/LectorXML-1.5-proyecto.zip)

## Vista previa privada en GitHub Codespaces

En GitHub, abre **Code → Codespaces → Create codespace on main**. Cuando termine de iniciar, abre **Ports**, verifica que el puerto `8080` indique **Private** y abre su URL con tu sesión de GitHub. La vista previa está disponible mientras el codespace se ejecuta.

## Ejecutar con Docker

```powershell
docker build -t lectorxml-portal:1.5 .
$env:LECTOR_PASSWORD = [System.Net.NetworkCredential]::new('', (Read-Host 'Contraseña del lector' -AsSecureString)).Password
try {
  docker run --rm -p 127.0.0.1:8080:8080 -e LECTOR_PASSWORD lectorxml-portal:1.5
} finally {
  Remove-Item Env:LECTOR_PASSWORD
}
```

Abre [Lector XML en tu computadora](http://127.0.0.1:8080/) e inicia sesión como `lector` con la contraseña que configuraste.

## Alojar el contenedor

Desde Render, conecta el repositorio privado y crea un Blueprint usando `render.yaml`. El Blueprint genera `LECTOR_PASSWORD`. El propietario puede consultarla en **Environment**. Abre el enlace HTTPS de Render e inicia sesión con el usuario `lector`.

La configuración inicia Nginx en el puerto 8080 y verifica la ruta `/healthz`. En el plan gratuito, el primer acceso después de un periodo de inactividad puede tardar cerca de un minuto.
