"""Servidor de la Bibliotecaria de Invigilans (Google Cloud Run, Python 3.12).

Recibe la pregunta y las fichas que el buscador de la web ya ha encontrado, y pide a
DeepSeek una respuesta breve que presente SOLO esas fichas, citadas como [1], [2]…
No recibe ni guarda datos personales. Variables de entorno:
  DEEPSEEK_API_KEY   clave de DeepSeek (obligatoria; se guarda como secreto en Cloud Run)
  LIMITE_DIARIO      número máximo de preguntas al día (por defecto 300)
  ORIGENES           orígenes permitidos, separados por comas (por defecto https://invigilans.org)
Punto de entrada: bibliotecaria
"""
import datetime as dt
import json
import os
import re
import threading
import urllib.request

import functions_framework

API = "https://api.deepseek.com/chat/completions"
MODELO = "deepseek-chat"
LIMITE = int(os.environ.get("LIMITE_DIARIO", "300"))
ORIGENES = [o.strip() for o in os.environ.get("ORIGENES", "https://invigilans.org,https://www.invigilans.org").split(",")]

INSTRUCCIONES = (
    "Eres la Bibliotecaria de Invigilans, una biblioteca jurídica sobre los derechos de las mujeres. "
    "Tu único trabajo es ayudar a encontrar documentos de la biblioteca. "
    "Reglas:\n"
    "1. Usa SOLO los documentos de la lista que te doy. No menciones ninguna ley, sentencia, artículo, fecha ni dato que no esté en esa lista.\n"
    "2. Cita cada documento que menciones con su número entre corchetes, por ejemplo [1] o [3].\n"
    "3. No des asesoramiento jurídico ni digas a nadie qué debe hacer en su caso. No interpretes las normas.\n"
    "4. Responde en español, con un tono cercano y claro, en 2 a 5 frases. Sin listas, sin enlaces, sin títulos.\n"
    "5. Si ningún documento responde a la pregunta, dilo con sencillez y sugiere buscar con otras palabras.\n"
    "6. Si la pregunta parece un caso personal, recuerda en una frase que para su caso concreto conviene hablar con una abogada o una asociación."
)

_estado = {"dia": None, "n": 0}
_cerrojo = threading.Lock()


def _cuota():
    hoy = dt.date.today().isoformat()
    with _cerrojo:
        if _estado["dia"] != hoy:
            _estado.update(dia=hoy, n=0)
        if _estado["n"] >= LIMITE:
            return False
        _estado["n"] += 1
        return True


def _cabeceras(origen):
    c = {"Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "3600"}
    if origen in ORIGENES:
        c["Access-Control-Allow-Origin"] = origen
        c["Vary"] = "Origin"
    return c


def _limpiar(texto, n):
    texto = re.sub(r"https?://\S+", "", texto)
    texto = re.sub(r"\[(\d+)\]", lambda m: m.group(0) if 1 <= int(m.group(1)) <= n else "", texto)
    texto = re.sub(r"[*#_`]", "", texto)
    return re.sub(r"[ \t]{2,}", " ", texto).strip()


@functions_framework.http
def bibliotecaria(request):
    origen = request.headers.get("Origin", "")
    cab = _cabeceras(origen)
    if request.method == "OPTIONS":
        return ("", 204, cab)
    if request.method != "POST" or origen not in ORIGENES:
        return (json.dumps({"error": "no permitido"}), 403, {**cab, "Content-Type": "application/json"})

    datos = request.get_json(silent=True) or {}
    pregunta = str(datos.get("pregunta", ""))[:300].strip()
    docs = datos.get("documentos") or []
    if not pregunta or not isinstance(docs, list) or not docs:
        return (json.dumps({"error": "faltan datos"}), 400, {**cab, "Content-Type": "application/json"})
    docs = docs[:8]
    if not _cuota():
        return (json.dumps({"error": "limite"}), 429, {**cab, "Content-Type": "application/json"})

    lista = "\n".join(
        f"[{i}] {str(d.get('titulo', ''))[:400]} — {str(d.get('organismo', ''))[:120]}, {str(d.get('fecha', ''))[:20]}"
        f" ({str(d.get('seccion', ''))[:40]}; temas: {', '.join(map(str, d.get('temas') or []))[:150]})"
        + (f". Resumen: {str(d.get('resumen'))[:300]}" if d.get("resumen") else "")
        for i, d in enumerate(docs, 1)
    )
    cuerpo = {
        "model": MODELO,
        "temperature": 0.2,
        "max_tokens": 350,
        "messages": [
            {"role": "system", "content": INSTRUCCIONES},
            {"role": "user", "content": f"Pregunta: {pregunta}\n\nDocumentos encontrados en la biblioteca:\n{lista}"},
        ],
    }
    req = urllib.request.Request(API, data=json.dumps(cuerpo).encode(), method="POST", headers={
        "Content-Type": "application/json", "Authorization": f"Bearer {os.environ['DEEPSEEK_API_KEY']}"})
    try:
        with urllib.request.urlopen(req, timeout=25) as r:
            texto = json.load(r)["choices"][0]["message"]["content"]
    except Exception:
        return (json.dumps({"error": "ia"}), 502, {**cab, "Content-Type": "application/json"})
    return (json.dumps({"texto": _limpiar(texto, len(docs))}, ensure_ascii=False), 200, {**cab, "Content-Type": "application/json"})
