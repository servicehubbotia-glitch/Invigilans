#!/usr/bin/env python3
"""Convierte la hoja «Invigilans — Agenda» en los datos que lee la web.

La hoja es privada y no se publica tal cual. Este programa lee sus dos
pestañas, exportadas como CSV, y escribe:

    datos/agenda.json            (pestaña de la agenda del año)
    datos/agenda_historico.json  (pestaña del archivo histórico)

Solo pasan a esos archivos las trece columnas de la lista COLUMNAS. Cualquier
otra columna que tenga la hoja se queda fuera.

Uso habitual (sin escribir rutas):

    1. Guarda los dos CSV en la carpeta scripts/entrada/, con el nombre que
       les pone Google al descargarlos.
    2. Ejecuta:  python3 scripts/exportar_agenda.py

También se pueden indicar los archivos a mano:

    python3 scripts/exportar_agenda.py --agenda ruta/agenda.csv --historico ruta/historico.csv

No necesita instalar nada más que Python 3.
"""

from __future__ import annotations

import argparse
import csv
import datetime as dt
import json
import re
import sys
import unicodedata
from pathlib import Path

# ---------------------------------------------------------------------------
# Ajustes. Si cambias el nombre de una pestaña o añades un tipo, es aquí.
# ---------------------------------------------------------------------------

# Nombres de las pestañas en la hoja de Google.
PESTANA_AGENDA = "Agenda 2027"
PESTANA_HISTORICO = "Efemérides 2008-2026"

# Únicas columnas que se publican, en este orden.
COLUMNAS = [
    "fecha_inicio", "fecha_fin", "hora", "titulo", "tipo", "organiza", "lugar",
    "comunidad", "modalidad", "enlace", "fuente", "recurrente", "notas",
]

# Valores admitidos. Deben coincidir con los de recursos/textos.js.
TIPOS = ["Fecha internacional", "Jornada", "Concentración", "Formación", "Congreso", "Plazo"]
MODALIDADES = ["Presencial", "En línea", "Mixta"]

# Otras formas de escribir lo mismo que se aceptan y se corrigen solas.
EQUIVALENCIAS_MODALIDAD = {
    "online": "En línea", "on line": "En línea", "virtual": "En línea", "telematica": "En línea",
    "hibrida": "Mixta", "hibrido": "Mixta", "semipresencial": "Mixta", "mixto": "Mixta",
}
VALORES_ANUAL = {"anual", "cada ano", "si", "x", "true", "verdadero"}
VALORES_NO_ANUAL = {"", "no", "false", "falso"}

RAIZ = Path(__file__).resolve().parent.parent
CARPETA_ENTRADA = RAIZ / "scripts" / "entrada"
SALIDA_AGENDA = RAIZ / "datos" / "agenda.json"
SALIDA_HISTORICO = RAIZ / "datos" / "agenda_historico.json"

# Palabras que identifican cada CSV por su nombre de archivo.
PISTAS_HISTORICO = ("efem", "historico", "archivo")
PISTAS_AGENDA = ("agenda",)


# ---------------------------------------------------------------------------
# Utilidades
# ---------------------------------------------------------------------------

def plano(texto: str) -> str:
    """Minúsculas, sin tildes y sin espacios de más: para comparar."""
    sin_tildes = "".join(
        c for c in unicodedata.normalize("NFD", texto or "") if unicodedata.category(c) != "Mn"
    )
    return re.sub(r"\s+", " ", sin_tildes).strip().lower()


def limpio(texto: str | None) -> str:
    """Quita saltos de línea y espacios repetidos."""
    return re.sub(r"\s+", " ", texto or "").strip()


def leer_fecha(texto: str) -> str | None:
    """Devuelve la fecha como AAAA-MM-DD, '' si está vacía o None si no se entiende."""
    texto = limpio(texto)
    if not texto:
        return ""
    m = re.fullmatch(r"(\d{4})-(\d{1,2})-(\d{1,2})", texto)
    if m:
        anio, mes, dia = (int(x) for x in m.groups())
    else:
        m = re.fullmatch(r"(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})", texto)
        if not m:
            return None
        dia, mes, anio = (int(x) for x in m.groups())
    try:
        return dt.date(anio, mes, dia).isoformat()
    except ValueError:
        return None


CANON_TIPOS = {plano(t): t for t in TIPOS}
CANON_MODALIDADES = {plano(m): m for m in MODALIDADES}
CANON_MODALIDADES.update(EQUIVALENCIAS_MODALIDAD)


class Resultado:
    def __init__(self) -> None:
        self.citas: list[dict] = []
        self.por_confirmar: list[dict] = []
        self.avisos: list[str] = []
        self.omitidas = 0
        self.columnas_ignoradas: list[str] = []


def convertir(ruta: Path) -> Resultado:
    """Lee un CSV y devuelve las entradas listas para publicar."""
    res = Resultado()
    with ruta.open(encoding="utf-8-sig", newline="") as archivo:
        filas = list(csv.reader(archivo))
    if not filas:
        raise SystemExit(f"El archivo {ruta.name} está vacío.")

    cabecera = [plano(c).replace(" ", "_") for c in filas[0]]
    faltan = [c for c in COLUMNAS if c not in cabecera]
    if faltan:
        raise SystemExit(
            f"En {ruta.name} faltan estas columnas en la primera fila: {', '.join(faltan)}.\n"
            "Comprueba que has descargado la pestaña correcta y que la primera fila tiene los nombres de las columnas."
        )
    posicion = {c: cabecera.index(c) for c in COLUMNAS}
    res.columnas_ignoradas = [
        limpio(c) for c, clave in zip(filas[0], cabecera) if clave and clave not in COLUMNAS
    ]

    for numero, fila in enumerate(filas[1:], start=2):
        valor = {c: limpio(fila[i]) if i < len(fila) else "" for c, i in posicion.items()}
        if not any(valor.values()):
            continue

        def omitir(motivo: str) -> None:
            res.omitidas += 1
            res.avisos.append(f"Fila {numero}: NO se publica. {motivo}")

        if not valor["titulo"]:
            omitir("Falta el título.")
            continue

        inicio, fin = leer_fecha(valor["fecha_inicio"]), leer_fecha(valor["fecha_fin"])
        if inicio is None or fin is None:
            cual = valor["fecha_inicio"] if inicio is None else valor["fecha_fin"]
            omitir(f"No entiendo la fecha «{cual}». Escríbela como 2027-03-08.")
            continue
        if inicio and fin and fin < inicio:
            omitir("La fecha de fin es anterior a la de inicio.")
            continue
        valor["fecha_inicio"], valor["fecha_fin"] = inicio, fin

        tipo = CANON_TIPOS.get(plano(valor["tipo"]))
        if not tipo:
            omitir(
                f"El tipo «{valor['tipo']}» no está en la lista ({', '.join(TIPOS)})."
                if valor["tipo"] else "Falta el tipo."
            )
            continue
        valor["tipo"] = tipo

        if valor["modalidad"]:
            modalidad = CANON_MODALIDADES.get(plano(valor["modalidad"]))
            if not modalidad:
                res.avisos.append(
                    f"Fila {numero}: la modalidad «{valor['modalidad']}» no está en la lista "
                    f"({', '.join(MODALIDADES)}). Se publica sin modalidad."
                )
                modalidad = ""
            valor["modalidad"] = modalidad

        if valor["enlace"] and not re.match(r"https?://\S+$", valor["enlace"], re.I):
            res.avisos.append(
                f"Fila {numero}: el enlace «{valor['enlace']}» no empieza por http:// o https://. Se publica sin enlace."
            )
            valor["enlace"] = ""

        recurrente = plano(valor["recurrente"])
        if recurrente in VALORES_ANUAL:
            valor["recurrente"] = "Anual"
        elif recurrente in VALORES_NO_ANUAL:
            valor["recurrente"] = ""
        else:
            res.avisos.append(
                f"Fila {numero}: en «recurrente» solo se admite «Anual» o vacío (hay «{valor['recurrente']}»). "
                "Se publica sin la etiqueta «Cada año»."
            )
            valor["recurrente"] = ""

        entrada = {c: valor[c] for c in COLUMNAS}
        if inicio or fin:
            res.citas.append(entrada)
        else:
            res.por_confirmar.append(entrada)

    res.citas.sort(key=lambda e: (e["fecha_inicio"] or e["fecha_fin"], e["fecha_fin"], plano(e["titulo"])))
    res.por_confirmar.sort(key=lambda e: plano(e["titulo"]))
    return res


def escribir(ruta: Path, res: Resultado, permitir_vacio: bool) -> str:
    """Escribe el JSON. Devuelve 'nuevo', 'cambiado' o 'igual'."""
    anterior = None
    if ruta.exists():
        try:
            anterior = json.loads(ruta.read_text(encoding="utf-8"))
        except json.JSONDecodeError:
            anterior = None

    total = len(res.citas) + len(res.por_confirmar)
    habia = len((anterior or {}).get("citas", [])) + len((anterior or {}).get("por_confirmar", []))
    if total == 0 and habia > 0 and not permitir_vacio:
        raise SystemExit(
            f"El CSV no tiene ninguna entrada válida y {ruta.name} tenía {habia}. "
            "No se cambia nada para no vaciar la web por error. "
            "Si de verdad quieres dejarla vacía, añade --permitir-vacio."
        )

    igual = (
        anterior is not None
        and anterior.get("citas") == res.citas
        and anterior.get("por_confirmar") == res.por_confirmar
    )
    # La fecha de actualización solo cambia si cambian los datos.
    actualizado = anterior.get("actualizado") if igual and anterior.get("actualizado") else dt.date.today().isoformat()

    def bloque(nombre: str, entradas: list[dict]) -> str:
        if not entradas:
            return f' "{nombre}": []'
        lineas = ",\n".join("  " + json.dumps(e, ensure_ascii=False) for e in entradas)
        return f' "{nombre}": [\n{lineas}\n ]'

    texto = (
        "{\n"
        f' "actualizado": {json.dumps(actualizado)},\n'
        + bloque("citas", res.citas) + ",\n"
        + bloque("por_confirmar", res.por_confirmar) + "\n"
        "}\n"
    )
    json.loads(texto)  # comprobación: lo escrito es un JSON correcto
    if igual and ruta.read_text(encoding="utf-8") == texto:
        return "igual"
    ruta.parent.mkdir(parents=True, exist_ok=True)
    ruta.write_text(texto, encoding="utf-8")
    return "cambiado" if anterior is not None else "nuevo"


def buscar_csv() -> tuple[Path | None, Path | None]:
    """Localiza los dos CSV en scripts/entrada/ por su nombre."""
    agenda = historico = None
    if not CARPETA_ENTRADA.is_dir():
        return None, None
    candidatos = sorted(CARPETA_ENTRADA.glob("*.csv"), key=lambda p: p.stat().st_mtime, reverse=True)
    for ruta in candidatos:
        nombre = plano(ruta.stem)
        # Google nombra el archivo «Hoja - Pestaña.csv»: lo que cuenta es la pestaña.
        # Algunos programas cambian los espacios y las tildes del nombre al guardarlo.
        pestana = nombre.replace("_-_", " - ").split(" - ")[-1]
        if any(p in pestana for p in PISTAS_HISTORICO):
            historico = historico or ruta
        elif any(p in pestana for p in PISTAS_AGENDA):
            agenda = agenda or ruta
    return agenda, historico


def main() -> int:
    parser = argparse.ArgumentParser(description="Genera datos/agenda.json y datos/agenda_historico.json a partir de los CSV de la hoja.")
    parser.add_argument("--agenda", type=Path, help="CSV de la pestaña de la agenda")
    parser.add_argument("--historico", type=Path, help="CSV de la pestaña del archivo histórico")
    parser.add_argument("--permitir-vacio", action="store_true", help="Permite dejar un archivo sin entradas")
    parser.add_argument("--estricto", action="store_true", help="Termina con error si alguna fila no se publica")
    args = parser.parse_args()

    agenda, historico = args.agenda, args.historico
    if not agenda and not historico:
        agenda, historico = buscar_csv()
    if not agenda and not historico:
        print(
            "No encuentro ningún CSV.\n"
            f"Guarda los dos archivos descargados de la hoja en la carpeta {CARPETA_ENTRADA.relative_to(RAIZ)}/ "
            "y vuelve a ejecutar este programa."
        )
        return 1

    omitidas = 0
    for nombre, ruta, salida in (("Agenda", agenda, SALIDA_AGENDA), ("Archivo histórico", historico, SALIDA_HISTORICO)):
        print(f"\n== {nombre} ==")
        if not ruta:
            print(f"No hay CSV para esta pestaña: {salida.relative_to(RAIZ)} se queda como estaba.")
            continue
        if not ruta.is_file():
            print(f"No existe el archivo {ruta}.")
            return 1
        res = convertir(ruta)
        estado = escribir(salida, res, args.permitir_vacio)
        omitidas += res.omitidas
        print(f"Leído: {ruta.name}")
        print(f"Con fecha: {len(res.citas)} · Fecha por confirmar: {len(res.por_confirmar)} · No publicadas: {res.omitidas}")
        if res.columnas_ignoradas:
            print("Columnas de la hoja que NO se publican: " + ", ".join(res.columnas_ignoradas))
        print({
            "nuevo": f"Creado {salida.relative_to(RAIZ)}",
            "cambiado": f"Actualizado {salida.relative_to(RAIZ)}",
            "igual": f"Sin cambios en {salida.relative_to(RAIZ)}",
        }[estado])
        if res.avisos:
            print("Avisos:")
            for aviso in res.avisos:
                print("  - " + aviso)

    print("\nHecho.")
    return 1 if (args.estricto and omitidas) else 0


if __name__ == "__main__":
    sys.exit(main())
