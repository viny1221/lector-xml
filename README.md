# Lector XML

Lee archivos XML en el navegador y consulta sus etiquetas, atributos y contenido. El archivo se procesa en el dispositivo.

- [Abrir el lector en GitHub Pages](https://viny1221.github.io/lector-xml/)
- [Abrir el lector servido por Docker en Render](https://lector-xml-viny1221.onrender.com/)
- [Descargar APK para Android 8 o posterior](docs/descargas/LectorXML-1.5.apk)
- [Descargar proyecto para Android Studio](docs/descargas/LectorXML-1.5-proyecto.zip)

## Ejecutar con Docker

La [imagen de Docker Hub](https://hub.docker.com/r/vyny12/lector-xml) incluye el lector y las dos descargas.

```sh
docker pull vyny12/lector-xml:1.5
docker run -d --name lector-xml-local --restart unless-stopped -p 127.0.0.1:8094:8080 vyny12/lector-xml:1.5
```

Abre [Lector XML en tu computadora](http://127.0.0.1:8094/). El lector local abre sin contraseña. Para reanudar el contenedor, usa `docker start lector-xml-local`.

## Alojar el contenedor

El archivo `render.yaml` configura un servicio web gratuito con Docker. Nginx escucha en el puerto 8080 y verifica la ruta `/healthz`. En Render, el primer acceso después de un periodo de inactividad puede tardar cerca de un minuto.
