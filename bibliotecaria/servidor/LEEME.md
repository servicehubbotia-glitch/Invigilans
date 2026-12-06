# Servidor de la Bibliotecaria de Invigilans

La web busca las fichas en sus propios catálogos y manda a este servidor la pregunta y las fichas encontradas. El servidor pide a DeepSeek una respuesta breve que use solo esas fichas y las cite como [1], [2]…

- No recibe ni guarda datos personales.
- Solo acepta peticiones desde invigilans.org.
- Tiene un límite diario de preguntas (`LIMITE_DIARIO`, por defecto 300).
- Si el servidor falla o se agota el límite, la web muestra las fichas sin redactar.

## Despliegue en Google Cloud Run

1. Cloud Run → Crear servicio → Usar un editor integrado para crear una función.
2. Nombre `invigilans-bibliotecaria`, región `europe-west1`, entorno Python 3.12, permitir acceso público.
3. Pegar `main.py` y `requirements.txt`. Punto de entrada: `bibliotecaria`.
4. Variables y secretos: `DEEPSEEK_API_KEY` como secreto de Secret Manager. Opcional: `LIMITE_DIARIO`.
5. Instancias máximas: 1.
6. Copiar la URL del servicio en la constante `SERVIDOR` de `bibliotecaria/bibliotecaria.js`.
