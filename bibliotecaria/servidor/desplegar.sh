#!/usr/bin/env bash
# Despliega el servidor de la Bibliotecaria en el proyecto «invigilans» de Google Cloud.
# Se ejecuta en Cloud Shell, en una carpeta donde estén main.py, requirements.txt y este archivo.
# Pregunta antes de cada paso que cambia algo. Se puede repetir sin estropear nada.
# Uso: bash desplegar.sh
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"

PROYECTO="invigilans"
REGION="europe-west1"
SERVICIO="invigilans-bibliotecaria"
CUENTA="bibliotecaria-servicio"
SECRETO="DEEPSEEK_API_KEY"

case "$PROYECTO" in
  *botia*) echo "ALTO: este guion no trabaja en proyectos de BOTIA. No se ha hecho nada."; exit 1 ;;
esac
CORREO_CUENTA="${CUENTA}@${PROYECTO}.iam.gserviceaccount.com"

# Todas las órdenes llevan el proyecto escrito: no dependen del que esté seleccionado en Cloud Shell.
g() { gcloud --project "$PROYECTO" "$@"; }
titulo() { printf '\n── %s\n' "$1"; }
confirmar() {
  local respuesta
  printf '\nPara seguir, escribe %s y pulsa Intro (cualquier otra cosa lo cancela): ' "$1"
  read -r respuesta
  if [ "$respuesta" != "$1" ]; then echo "Cancelado. No se ha hecho nada más."; exit 1; fi
}
con_reintentos() {  # una cuenta recién creada tarda unos segundos en poder recibir permisos
  local intento
  for intento in 1 2 3 4 5 6; do
    if "$@" >/dev/null 2>/tmp/bib_error.txt; then return 0; fi
    [ "$intento" -lt 6 ] && sleep 10
  done
  cat /tmp/bib_error.txt >&2
  return 1
}

for archivo in main.py requirements.txt; do
  if [ ! -f "$archivo" ]; then echo "ALTO: falta $archivo en esta carpeta."; exit 1; fi
done
if ! NUMERO="$(g projects describe "$PROYECTO" --format='value(projectNumber)' 2>/dev/null)" || [ -z "$NUMERO" ]; then
  echo "ALTO: no se puede abrir el proyecto «$PROYECTO» con esta cuenta de Google."
  exit 1
fi
URL="https://${SERVICIO}-${NUMERO}.${REGION}.run.app"
CUENTA_CONSTRUCCION="${NUMERO}-compute@developer.gserviceaccount.com"

cat <<TEXTO
Proyecto: $PROYECTO (número $NUMERO)

Primera parte, preparar. Va a:
  1. Encender en el proyecto las piezas de Google que usa el servidor (encenderlas no cuesta dinero).
  2. Crear la cuenta de servicio $CORREO_CUENTA
  3. Guardar la clave de DeepSeek como secreto «$SECRETO» (te la pedirá; no se ve al escribirla).
  4. Dar a esa cuenta permiso para leer ese secreto y nada más.
No toca ningún otro proyecto ni el servidor que funciona ahora.
TEXTO
confirmar SI

titulo "1. Encender las piezas de Google"
g services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com \
  logging.googleapis.com iam.googleapis.com secretmanager.googleapis.com
echo "Hecho."

titulo "2. Cuenta de servicio"
if g iam service-accounts describe "$CORREO_CUENTA" >/dev/null 2>&1; then
  echo "Ya existía: $CORREO_CUENTA"
else
  g iam service-accounts create "$CUENTA" --display-name "Bibliotecaria: servidor" \
    --description "Servidor de la Bibliotecaria de Invigilans. Solo lee el secreto $SECRETO."
  echo "Creada: $CORREO_CUENTA"
fi

titulo "3. Clave de DeepSeek"
if g secrets describe "$SECRETO" >/dev/null 2>&1; then
  echo "El secreto «$SECRETO» ya existe en $PROYECTO: se usa el que hay."
else
  printf 'Pega la clave de DeepSeek y pulsa Intro (no se verá en pantalla): '
  read -rs CLAVE
  echo
  CLAVE="$(printf '%s' "$CLAVE" | tr -d '[:space:]')"
  if [ -z "$CLAVE" ]; then echo "ALTO: no has pegado ninguna clave. No se ha guardado nada."; exit 1; fi
  printf '%s' "$CLAVE" | g secrets create "$SECRETO" --data-file=- --replication-policy=automatic >/dev/null
  unset CLAVE
  echo "Guardada como secreto «$SECRETO»."
fi

titulo "4. Permisos"
con_reintentos g secrets add-iam-policy-binding "$SECRETO" \
  --member "serviceAccount:$CORREO_CUENTA" --role roles/secretmanager.secretAccessor --quiet
echo "La cuenta del servidor puede leer el secreto «$SECRETO» y nada más."
if g iam service-accounts describe "$CUENTA_CONSTRUCCION" >/dev/null 2>&1; then
  con_reintentos g projects add-iam-policy-binding "$PROYECTO" \
    --member "serviceAccount:$CUENTA_CONSTRUCCION" --role roles/run.builder --condition=None --quiet
  echo "La cuenta que construye el servidor ($CUENTA_CONSTRUCCION) tiene permiso para construirlo."
else
  echo "Todavía no existe la cuenta $CUENTA_CONSTRUCCION. Si el despliegue falla al construir, repite este guion."
fi

cat <<TEXTO

── Segunda parte: desplegar
  Proyecto:    $PROYECTO (número $NUMERO)
  Servidor:    $SERVICIO, en $REGION, con 1 instancia como máximo
  Dirección:   $URL
  Funciona con $CORREO_CUENTA
  Lee:         solo el secreto «$SECRETO»

Coste: con el uso de la web entra en la parte gratuita de Cloud Run. Las respuestas las cobra
DeepSeek en tu cuenta de DeepSeek, igual que ahora.
El servidor antiguo sigue funcionando: la web no cambia hasta que se cambie su dirección.
TEXTO
confirmar DESPLEGAR

titulo "Desplegando (tarda unos minutos)"
FUENTE="$(mktemp -d)"
cp main.py requirements.txt "$FUENTE/"
g run deploy "$SERVICIO" \
  --source "$FUENTE" \
  --function bibliotecaria \
  --base-image python312 \
  --region "$REGION" \
  --service-account "$CORREO_CUENTA" \
  --allow-unauthenticated \
  --max-instances 1 \
  --set-secrets "DEEPSEEK_API_KEY=${SECRETO}:latest" \
  --quiet

titulo "Comprobación"
FALLOS=0
CODIGO="$(curl -s -o /dev/null -w '%{http_code}' -X POST "$URL" -H 'Content-Type: application/json' -d '{}' || true)"
if [ "$CODIGO" = "403" ]; then echo "BIEN  rechaza las peticiones que no vienen de invigilans.org"
else echo "MAL   una petición de fuera debería recibir 403 y recibe $CODIGO"; FALLOS=$((FALLOS + 1)); fi
CODIGO="$(curl -s -o /tmp/bib_respuesta.json -w '%{http_code}' -X POST "$URL" \
  -H 'Origin: https://invigilans.org' -H 'Content-Type: application/json' \
  -d '{"pregunta":"¿Qué es la CEDAW?","documentos":[{"titulo":"Convención sobre la eliminación de todas las formas de discriminación contra la mujer","organismo":"Naciones Unidas","fecha":"1979","seccion":"Internacional","temas":["CEDAW"]}]}' || true)"
if [ "$CODIGO" = "200" ] && grep -q '"texto"' /tmp/bib_respuesta.json; then
  echo "BIEN  responde a una pregunta de prueba como si viniera de la web (gasta 1 de las preguntas de hoy):"
  echo "      $(head -c 300 /tmp/bib_respuesta.json)"
else
  echo "MAL   la pregunta de prueba recibe $CODIGO: $(head -c 300 /tmp/bib_respuesta.json 2>/dev/null)"
  echo "      Si pone «ia», la clave de DeepSeek no vale o DeepSeek no responde."
  FALLOS=$((FALLOS + 1))
fi

echo
if [ "$FALLOS" != "0" ]; then
  echo "HAY $FALLOS COSAS QUE REVISAR. Copia este texto entero y pásalo para que te digan qué hacer."
  echo "La web sigue usando el servidor antiguo: no se ha roto nada."
  exit 1
fi
cat <<TEXTO
DESPLEGADO Y COMPROBADO. Falta un único cambio para que la web lo use:
en el archivo bibliotecaria/bibliotecaria.js del repositorio de la web, la línea que empieza por

    const SERVIDOR = "https://invigilans-bibliotecaria-888782651551.europe-west1.run.app";

tiene que quedar con esta dirección:

    $URL

Hasta que se cambie esa línea, la web sigue usando el servidor antiguo.
TEXTO
