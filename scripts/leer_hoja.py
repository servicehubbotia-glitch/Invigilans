#!/usr/bin/env python3
"""Descarga las dos pestañas de la hoja privada «Invigilans — Agenda» como CSV.

Lo usa el flujo automático (.github/workflows/agenda.yml). Entra en la hoja con
una cuenta de servicio que solo puede LEER, y deja los CSV en scripts/entrada/
para que después los convierta scripts/exportar_agenda.py.

Necesita dos datos, que se guardan como secretos del repositorio y nunca se
escriben en el código:

    GOOGLE_CUENTA_SERVICIO  contenido del archivo .json de la cuenta de servicio
    AGENDA_HOJA_ID          identificador de la hoja (lo que va entre /d/ y /edit en su dirección)
"""

from __future__ import annotations

import csv
import json
import os
import sys
from urllib.parse import quote

from google.auth.transport.requests import AuthorizedSession
from google.oauth2 import service_account

from exportar_agenda import CARPETA_ENTRADA, PESTANA_AGENDA, PESTANA_HISTORICO, PISTAS_HISTORICO, plano

SOLO_LECTURA = ["https://www.googleapis.com/auth/spreadsheets.readonly"]
API = "https://sheets.googleapis.com/v4/spreadsheets"


def elegir(titulos: list[str], nombre: str, historico: bool) -> str | None:
    """Busca la pestaña por su nombre exacto y, si la han renombrado, por parecido."""
    if nombre in titulos:
        return nombre
    for titulo in titulos:
        es_historico = any(p in plano(titulo) for p in PISTAS_HISTORICO)
        if historico and es_historico:
            return titulo
        if not historico and not es_historico and plano(titulo).startswith("agenda"):
            return titulo
    return None


def main() -> int:
    clave = os.environ.get("GOOGLE_CUENTA_SERVICIO", "").strip()
    hoja = os.environ.get("AGENDA_HOJA_ID", "").strip()
    if not clave or not hoja:
        print("Faltan los secretos GOOGLE_CUENTA_SERVICIO o AGENDA_HOJA_ID. Mira el README, apartado «Flujo automático».")
        return 1
    try:
        datos_clave = json.loads(clave)
    except json.JSONDecodeError:
        print("El secreto GOOGLE_CUENTA_SERVICIO no contiene el archivo .json completo de la cuenta de servicio.")
        return 1

    credenciales = service_account.Credentials.from_service_account_info(datos_clave, scopes=SOLO_LECTURA)
    sesion = AuthorizedSession(credenciales)

    r = sesion.get(f"{API}/{hoja}", params={"fields": "sheets.properties.title"}, timeout=30)
    if r.status_code in (403, 404):
        print(
            "La cuenta de servicio no puede abrir la hoja. Compártela con su correo "
            f"({datos_clave.get('client_email', 'el de la cuenta de servicio')}) como «Lector» y comprueba el identificador."
        )
        return 1
    r.raise_for_status()
    titulos = [s["properties"]["title"] for s in r.json().get("sheets", [])]

    CARPETA_ENTRADA.mkdir(parents=True, exist_ok=True)
    for nombre, historico, archivo in ((PESTANA_AGENDA, False, "agenda.csv"), (PESTANA_HISTORICO, True, "historico.csv")):
        pestana = elegir(titulos, nombre, historico)
        if not pestana:
            print(f"No encuentro la pestaña «{nombre}». Pestañas que hay: {', '.join(titulos)}.")
            return 1
        r = sesion.get(
            f"{API}/{hoja}/values/{quote(pestana, safe='')}",
            params={"valueRenderOption": "FORMATTED_VALUE", "majorDimension": "ROWS"},
            timeout=60,
        )
        r.raise_for_status()
        filas = r.json().get("values", [])
        ancho = max((len(f) for f in filas), default=0)
        with (CARPETA_ENTRADA / archivo).open("w", encoding="utf-8", newline="") as salida:
            csv.writer(salida).writerows(f + [""] * (ancho - len(f)) for f in filas)
        print(f"Pestaña «{pestana}»: {max(len(filas) - 1, 0)} filas leídas.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
