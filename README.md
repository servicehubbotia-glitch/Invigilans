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

La agenda está en `agenda.json`: cada actividad lleva `fecha` (AAAA-MM-DD), `titulo`, `lugar` y `enlace`.

Invigilans orienta y cita las fuentes, pero no sustituye el asesoramiento de una abogada. El texto que vale es el de la fuente oficial.

## Licencia

El contenido propio de Invigilans se publica con la licencia [CC BY-NC-SA 4.0](LICENSE.md). Los textos oficiales pertenecen a los organismos que los publican y se rigen por sus propias condiciones.
