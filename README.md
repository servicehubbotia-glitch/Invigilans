# Invigilans

*Vigilantibus, non dormientibus, iura subveniunt.*
El derecho ayuda a quienes vigilan, no a quienes duermen.

Biblioteca de textos jurídicos sobre los derechos de las mujeres. Cada documento tiene una ficha con sus datos y el enlace a la fuente oficial.

- `espana/`: 976 documentos españoles, estatales y autonómicos.
- `europa/`: 1301 documentos del Consejo de Europa y de la Unión Europea.
- `internacional/`: 2083 documentos internacionales.
- `analisis/`: 43 análisis, estudios y propuestas de la Asociación de Mujeres Juristas Themis, con resumen propio y enlace a su web. Los documentos son obra de Themis y no se alojan aquí.
- `novedades/`: lo que publica cada día el BOE sobre los derechos de las mujeres.

## Vigilantes

Cada mañana, el flujo `.github/workflows/vigilantes.yml` ejecuta `vigilantes/vigila_boe.py`: lee el sumario oficial del BOE (API de datos abiertos), incluido el suplemento del Tribunal Constitucional, y añade a `novedades.json` las disposiciones y sentencias que tratan de los derechos de las mujeres, clasificadas por temas.

La agenda tiene su propio apartado más abajo.

Invigilans orienta y cita las fuentes, pero no sustituye el asesoramiento de una abogada. El texto que vale es el de la fuente oficial.

## Agenda

La agenda se ve en `agenda.html` y el archivo de años anteriores en `agenda-archivo.html`. La portada enseña las cinco próximas citas.

Al abrir `agenda.html` se ve el calendario, en el mes actual o, si no tiene citas, en el primero que las tenga. En pantallas anchas es una cuadrícula del mes con los títulos enteros; en el móvil y en pantallas estrechas (menos de 1000 píxeles de ancho) es una semana, con un día por fila, porque en la cuadrícula no caben los títulos. El botón «Lista» enseña toda la agenda con su buscador.

En la agenda y en el archivo, el botón flotante de la Bibliotecaria es solo un icono redondo, con el texto «¿Te ayudo a buscar?» como etiqueta al pasar el ratón, y no tapa nada: en pantallas anchas flota en el margen derecho de la página, y en el móvil va dentro de una franja fija al pie. Esos ajustes están al final de `recursos/agenda.css` y solo afectan a estas dos páginas.

La página no usa cookies ni envía nada de quien la visita. Solo anota, en el navegador de esa persona y mientras dura la visita, si ha preferido la lista al calendario; se borra al cerrar la pestaña.

Los datos salen de la hoja de Google «Invigilans — Agenda», que es privada y no se publica tal cual. De ella solo pasan a la web estas trece columnas: `fecha_inicio`, `fecha_fin`, `hora`, `titulo`, `tipo`, `organiza`, `lugar`, `comunidad`, `modalidad`, `enlace`, `fuente`, `recurrente` y `notas`. Cualquier otra columna que tenga la hoja se queda fuera.

| Archivo | Para qué sirve |
| --- | --- |
| `datos/agenda.json` | Citas de la pestaña «Agenda 2027». Lo genera el programa; no se edita a mano. |
| `datos/agenda_historico.json` | Citas de la pestaña «Efemérides 2008-2026». Igual. |
| `scripts/exportar_agenda.py` | Convierte los CSV de la hoja en esos dos archivos. |
| `scripts/leer_hoja.py` | Lo usa solo el flujo automático para leer la hoja. |
| `config.js` | Ajustes: enlace del formulario «Proponer un acto», idioma y días de «Próximas citas». |
| `recursos/textos.js` | Todas las frases de la interfaz, para traducirlas. |
| `recursos/agenda*.js`, `recursos/agenda.css` | Funcionamiento y aspecto de las dos páginas. |

### Cómo se rellena la hoja

- **Fechas**: con la forma `2027-03-08`. Si hay inicio y fin, la cita dura esos días. Si solo hay fin, se muestra ese día como «Hasta el…». Si no hay ninguna, va al apartado «Fecha por confirmar».
- **tipo**: Fecha internacional, Jornada, Concentración, Formación, Congreso o Plazo. Una fila con otro tipo no se publica y el programa avisa.
- **modalidad**: Presencial, En línea o Mixta, o vacía.
- **comunidad**: el nombre de la comunidad autónoma; `España` para lo que es de ámbito estatal; vacía para lo internacional.
- **enlace**: la dirección completa, empezando por `https://`.
- **recurrente**: `Anual` para lo que se repite cada año (la web pone la etiqueta «Cada año»); si no, vacía.
- **notas**: se publican, dentro de «Más información». No escribas ahí nada que no deba verse.

Las citas de más de una semana no llenan todos los días del calendario: aparecen el día que empiezan y el día que terminan.

### Actualizar la web a mano

1. Abre la hoja «Invigilans — Agenda» en un ordenador.
2. Pulsa la pestaña «Agenda 2027». En el menú: Archivo → Descargar → Valores separados por comas (.csv).
3. Pulsa la pestaña «Efemérides 2008-2026» y repite la descarga.
4. Mueve los dos archivos descargados a la carpeta `scripts/entrada/` del repositorio, sin cambiarles el nombre. Esos archivos no se suben nunca: la carpeta está excluida.
5. Abre una terminal en la carpeta del repositorio y escribe `python3 scripts/exportar_agenda.py` (en Windows, `python scripts\exportar_agenda.py`).
6. Lee lo que responde. Dice cuántas citas ha leído y, si alguna fila tiene un error, en qué fila está y qué le pasa. Corrige la hoja y repite si hace falta.
7. Sube los cambios: `git add datos`, después `git commit -m "Agenda actualizada"` y después `git push`.

Si solo descargas una de las dos pestañas, la otra se queda como estaba. Si cambias el nombre de una pestaña, cámbialo también al principio de `scripts/exportar_agenda.py`.

### Flujo automático (opcional, apagado)

`.github/workflows/agenda.yml` hace lo mismo cada noche sin descargar nada, leyendo la hoja con una cuenta de servicio que solo puede leer. Está apagado hasta que existan los dos secretos y la variable de abajo.

Para encenderlo:

1. Entra en [console.cloud.google.com](https://console.cloud.google.com) con la cuenta de Google dueña de la hoja y elige el proyecto `invigilans`.
2. En «APIs y servicios» → «Biblioteca», busca «Google Sheets API» y pulsa «Habilitar».
3. En «IAM y administración» → «Cuentas de servicio», pulsa «Crear cuenta de servicio». Nombre: `lector-agenda`. No le des ningún permiso ni rol: pulsa «Listo».
4. Abre la cuenta recién creada, pestaña «Claves» → «Agregar clave» → «Crear clave nueva» → JSON. Se descarga un archivo.
5. Copia el correo de la cuenta de servicio (acaba en `iam.gserviceaccount.com`). En la hoja de Google, pulsa «Compartir», pega ese correo y dale el permiso **Lector**. Solo esa hoja.
6. En GitHub, en el repositorio: Settings → Secrets and variables → Actions → New repository secret. Crea dos:
   - `GOOGLE_CUENTA_SERVICIO`: abre el archivo descargado con el bloc de notas, copia todo y pégalo.
   - `AGENDA_HOJA_ID`: lo que hay en la dirección de la hoja entre `/d/` y `/edit`.
7. En la misma página, pestaña Variables → New repository variable: nombre `AGENDA_AUTOMATICA`, valor `si`.
8. Prueba: pestaña Actions → «Agenda» → Run workflow. Si termina en verde, ya funciona cada noche.
9. Borra de tu ordenador el archivo de la clave.

Para apagarlo, borra la variable `AGENDA_AUTOMATICA`. Si alguna fila de la hoja tiene un error, el flujo publica las demás y termina en rojo para avisarte; el motivo está en el paso «Generar los datos de la web».

### Proponer un acto

El botón «Proponer un acto» lleva a un formulario de Google. Aparece cuando se pone su enlace en `config.js`, en `formularioProponerActo`.

Las propuestas no se publican solas. Llegan a una hoja aparte, la de respuestas del formulario, que no tiene relación con la web. Para aprobar una:

1. Abre la hoja de respuestas y lee la propuesta. Comprueba en el enlace público que el acto existe y que los datos coinciden.
2. Añade una fila nueva en la pestaña «Agenda 2027» de «Invigilans — Agenda» y copia cada dato a su columna (la tabla de abajo dice cuál). Escribe la fecha como `2027-03-08`.
3. **No copies el correo de contacto** ni nada que identifique a una persona. La hoja de la agenda solo lleva datos de la entidad y del acto.
4. En la hoja de respuestas, anota en una columna tuya (por ejemplo `estado`) «publicada» o «descartada».
5. Actualiza la web a mano o espera al flujo de la noche.

Preguntas del formulario, en este orden:

| N.º | Pregunta | Tipo de pregunta | Obligatoria | Columna de la agenda |
| --- | --- | --- | --- | --- |
| 1 | Nombre de la entidad que organiza | Respuesta corta | Sí | `organiza` |
| 2 | Correo de contacto de la entidad | Respuesta corta, con validación de correo | Sí | Ninguna: no se publica |
| 3 | Web o perfil público de la entidad | Respuesta corta, con validación de URL | No | Ninguna: sirve para comprobar |
| 4 | Título del acto | Respuesta corta | Sí | `titulo` |
| 5 | Tipo de acto | Desplegable: Jornada, Concentración, Formación, Congreso, Plazo | Sí | `tipo` |
| 6 | Fecha de inicio | Fecha | No | `fecha_inicio` |
| 7 | Fecha de fin | Fecha | No | `fecha_fin` |
| 8 | Hora | Respuesta corta | No | `hora` |
| 9 | Modalidad | Varias opciones: Presencial, En línea, Mixta | Sí | `modalidad` |
| 10 | Lugar | Respuesta corta | No | `lugar` |
| 11 | Comunidad autónoma | Desplegable | Sí | `comunidad` |
| 12 | Enlace a la página pública del acto | Respuesta corta, con validación de URL | Sí | `enlace` y `fuente` |
| 13 | ¿Se celebra cada año? | Varias opciones: Sí, No | Sí | `recurrente` («Anual» si es sí) |
| 14 | Información útil para quien asista | Párrafo, máximo 300 caracteres | No | `notas` |
| 15 | Confirmación | Casilla única | Sí | Ninguna |

En la pregunta 11, «Toda España» se pasa a la agenda como `España` e «Internacional» se deja vacía.

### Traducir la agenda

Todas las frases están en `recursos/textos.js`, con las instrucciones al principio del archivo. Al añadir una segunda lengua, la página enseña sola el selector de idioma. Los títulos y las notas de cada cita se muestran como están en la hoja.

### Menú

El menú está escrito dentro de cada página. Las páginas nuevas que se añadan a la biblioteca tienen que llevar también el enlace «Agenda».

## Licencia

El contenido propio de Invigilans se publica con la licencia [CC BY-NC-SA 4.0](LICENSE.md). Los textos oficiales pertenecen a los organismos que los publican y se rigen por sus propias condiciones.
