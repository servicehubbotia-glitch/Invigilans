/* Ajustes de la agenda de Invigilans.
   Para cambiar algo, edita solo el valor que va entre comillas o el número. */
window.INVIGILANS_CONFIG = {
  // Enlace al formulario de Google «Proponer un acto».
  // Mientras esté vacío (""), el botón no aparece en la página.
  formularioProponerActo: "",

  // Idioma en que se abre la agenda. Tiene que existir en recursos/textos.js.
  idioma: "es",

  // Cuántos días abarca el bloque «Próximas citas».
  diasProximas: 30,

  // Dónde están los datos que genera scripts/exportar_agenda.py.
  datos: {
    agenda: "/datos/agenda.json",
    historico: "/datos/agenda_historico.json"
  }
};
