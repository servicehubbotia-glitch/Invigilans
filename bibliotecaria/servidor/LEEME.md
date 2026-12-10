# Servidor de la Bibliotecaria de Invigilans

La web busca las fichas en sus propios catálogos y manda a este servidor la pregunta y las fichas encontradas. El servidor pide a DeepSeek una respuesta breve que use solo esas fichas y las cite como [1], [2]…

- No recibe ni guarda datos personales.
- Solo acepta peticiones desde invigilans.org.
- Tiene un límite diario de preguntas (`LIMITE_DIARIO`, por defecto 300).
- Si el servidor falla o se agota el límite, la web muestra las fichas sin redactar.

## Qué usa de Google Cloud

No lee ningún dato de Google Cloud: ni tablas de BigQuery ni hojas de cálculo. Del proyecto solo usa tres cosas:

- el servicio de Cloud Run donde funciona (`invigilans-bibliotecaria`, región `europe-west1`);
- un secreto, `DEEPSEEK_API_KEY`, con la clave de DeepSeek;
- una cuenta de servicio, `bibliotecaria-servicio`, que solo puede leer ese secreto.

## Despliegue en Google Cloud Run (proyecto `invigilans`)

Se hace desde Cloud Shell con el guion `desplegar.sh` de esta carpeta. El guion pregunta antes de cada parte, pide la clave de DeepSeek sin enseñarla en pantalla, despliega y comprueba que el servidor responde. No toca ningún otro proyecto.

1. Abrir https://console.cloud.google.com/ con el proyecto `invigilans` y pulsar el icono de Cloud Shell (arriba a la derecha, `>_`).
2. Pegar estas líneas en la terminal y pulsar Intro:

   ```
   mkdir -p ~/bibliotecaria-invigilans && cd ~/bibliotecaria-invigilans
   for f in main.py requirements.txt desplegar.sh; do curl -fsSLO "https://raw.githubusercontent.com/servicehubbotia-glitch/Invigilans/main/bibliotecaria/servidor/$f"; done
   bash desplegar.sh
   ```

3. Escribir `SI` cuando lo pida, pegar la clave de DeepSeek cuando la pida y, para desplegar, escribir `DESPLEGAR`.
4. Al terminar, el guion enseña la dirección nueva del servidor. Esa dirección va en la constante `SERVIDOR` de `bibliotecaria/bibliotecaria.js`. Hasta que se cambie esa línea, la web sigue usando el servidor anterior.

Para cambiar más adelante el límite diario o los orígenes permitidos: Cloud Run → `invigilans-bibliotecaria` → «Edit & deploy new revision» → «Variables & secrets» (`LIMITE_DIARIO`, `ORIGENES`).
