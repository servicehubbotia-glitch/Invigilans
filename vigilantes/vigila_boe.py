"""Vigilante del BOE para Invigilans.

Lee el sumario oficial del BOE (API de datos abiertos) de los días indicados,
se queda con las disposiciones, resoluciones y sentencias del Tribunal Constitucional
que tratan de los derechos de las mujeres, y las añade a novedades.json.

Uso:
    python3 vigilantes/vigila_boe.py                 # hoy y los 6 días anteriores
    python3 vigilantes/vigila_boe.py --dias 30
    python3 vigilantes/vigila_boe.py --desde-archivo carpeta/   (pruebas, sumarios ya descargados)
"""
import argparse
import datetime as dt
import json
import re
import sys
import time
import unicodedata
import urllib.request
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
NOVEDADES = RAIZ / "novedades.json"
API = "https://www.boe.es/datosabiertos/api/boe/sumario/{}"
MAX_NOVEDADES = 400

# Secciones que se vigilan: I Disposiciones generales, III Otras disposiciones,
# T Tribunal Constitucional. Las oposiciones y los anuncios no entran.
SECCIONES = {"1": "Disposición general", "3": "Otra disposición", "T": "Tribunal Constitucional"}

TEMAS = {
    "Violencia de género": r"violencia (de genero|sobre la mujer|contra las mujeres|machista|vicaria)|victimas de (la )?violencia de genero|orden(es)? de proteccion",
    "Violencia sexual": r"violencia sexual|libertad sexual|agresion(es)? sexual|abuso(s)? sexual|acoso sexual|mutilacion genital|matrimonio(s)? forzado",
    "Trata y explotación sexual": r"trata de (seres humanos|mujeres|personas)|explotacion sexual|prostitucion",
    "Igualdad y discriminación por sexo": r"igualdad (efectiva )?(entre|de) mujeres y hombres|igualdad de (trato|genero)|discriminacion (por razon de sexo|por sexo|de genero|contra la mujer)|por razon de (sexo|genero)|instituto de las mujeres|perspectiva de genero",
    "Igualdad salarial": r"brecha (salarial|de genero)|igualdad (salarial|retributiva)|transparencia retributiva",
    "Maternidad y conciliación": r"maternidad|embarazo|lactancia|conciliacion|corresponsabilidad|nacimiento y cuidado",
    "Salud sexual y reproductiva": r"salud sexual|interrupcion voluntaria del embarazo|aborto|reproduccion asistida",
    "Representación y paridad": r"paridad|paritaria|composicion equilibrada",
    "Mujeres": r"\bmujer(es)?\b|feminis",
}
# Lo que menciona estos términos pero es rutina administrativa.
EXCLUIR = r"registra y publica el plan de igualdad|plan de igualdad de (la|las|los|el) (empresa|grupo)|convocatoria de (pruebas|oposicion)|tribunal calificador"


def plano(t):
    t = unicodedata.normalize("NFKD", t)
    return "".join(c for c in t if not unicodedata.combining(c)).lower()


def temas_de(titulo):
    p = plano(titulo)
    if re.search(EXCLUIR, p):
        return []
    temas = [k for k, rx in TEMAS.items() if re.search(rx, p)]
    if "interrupcion voluntaria del embarazo" in p and "Maternidad y conciliación" in temas:
        temas.remove("Maternidad y conciliación")
    if temas == ["Mujeres"]:
        return temas
    return [t for t in temas if t != "Mujeres"]


def nivel_de(titulo, seccion):
    p = plano(titulo)
    if seccion == "T":
        return "sentencia"
    if re.search(r"\bconvenio\b|\badenda\b|subvencion|ayudas|bases reguladoras|premio", p):
        return "convenio"
    if re.match(r"(ley|real decreto|orden|instruccion|circular|acuerdo .*consejo general del poder judicial|resolucion .*(congreso|senado).*convalidacion)", p):
        return "norma"
    return "otro"


def lista(x):
    if x is None:
        return []
    return x if isinstance(x, list) else [x]


def items_de(sumario):
    for diario in lista(sumario["data"]["sumario"]["diario"]):
        for sec in lista(diario.get("seccion")):
            if sec.get("codigo") not in SECCIONES:
                continue
            for dep in lista(sec.get("departamento")):
                cuerpo = dep.get("texto") if isinstance(dep.get("texto"), dict) else dep
                grupos = lista(cuerpo.get("epigrafe")) or [cuerpo]
                for g in grupos:
                    for it in lista(g.get("item")):
                        yield sec["codigo"], dep.get("nombre", ""), g.get("nombre", ""), it


def novedades_de(sumario, fecha):
    out = []
    for sec, dep, epi, it in items_de(sumario):
        titulo = it.get("titulo", "").strip()
        temas = temas_de(titulo)
        if not temas:
            continue
        ident = it.get("identificador", "")
        out.append({
            "id": ident,
            "fecha": fecha,
            "fuente": "BOE",
            "tipo": SECCIONES[sec],
            "organismo": dep.title() if dep.isupper() else dep,
            "titulo": titulo,
            "temas": temas,
            "nivel": nivel_de(titulo, sec),
            "enlace": f"https://www.boe.es/diario_boe/txt.php?id={ident}",
        })
    return out


def descarga(fecha):
    req = urllib.request.Request(API.format(fecha.strftime("%Y%m%d")),
                                 headers={"Accept": "application/json", "User-Agent": "Invigilans/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        if e.code == 404:  # domingo o día sin BOE
            return None
        raise


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dias", type=int, default=7)
    ap.add_argument("--desde-archivo", type=Path)
    a = ap.parse_args()

    previas = json.loads(NOVEDADES.read_text(encoding="utf-8")) if NOVEDADES.exists() else {"novedades": []}
    vistas = {n["id"] for n in previas["novedades"]}
    nuevas = []
    if a.desde_archivo:
        for f in sorted(a.desde_archivo.glob("boe_*.json")):
            d = f.stem.split("_")[1]
            nuevas += novedades_de(json.loads(f.read_text()), f"{d[:4]}-{d[4:6]}-{d[6:]}")
    else:
        hoy = dt.date.today()
        for i in range(a.dias):
            dia = hoy - dt.timedelta(days=i)
            s = descarga(dia)
            if s:
                nuevas += novedades_de(s, dia.isoformat())
            time.sleep(1)
    nuevas = [n for n in nuevas if n["id"] not in vistas]
    todas = sorted(previas["novedades"] + nuevas, key=lambda n: (n["fecha"], n["id"]), reverse=True)[:MAX_NOVEDADES]
    NOVEDADES.write_text(json.dumps({"actualizado": dt.date.today().isoformat(), "novedades": todas},
                                    ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"{len(nuevas)} novedades nuevas; {len(todas)} en total")
    for n in nuevas:
        print(f"- {n['fecha']} [{', '.join(n['temas'])}] {n['titulo'][:140]}")


if __name__ == "__main__":
    sys.exit(main())
