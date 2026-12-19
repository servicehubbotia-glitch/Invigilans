/* Textos de la agenda de Invigilans.

   Todas las frases que se ven en agenda.html y agenda-archivo.html están aquí.

   PARA AÑADIR OTRA LENGUA (catalán, gallego, euskera, aranés…):
   1. Copia el bloque «es: { … }» entero y pégalo debajo, antes de la última llave.
   2. Cambia «es» por el código de la lengua: ca, gl, eu, oc…
   3. Traduce solo lo que va entre comillas A LA DERECHA de los dos puntos.
      No traduzcas lo que va a la izquierda ni lo que va entre llaves, como {n} o {fecha}.
   4. En «tipos», «modalidades» y «comunidades», la izquierda es el valor tal como
      está escrito en la hoja y la derecha es cómo se muestra.
   Cuando haya más de una lengua, la página enseña sola el selector de idioma.
   Lo que falte por traducir se muestra en castellano. */
window.INVIGILANS_TEXTOS = {
  es: {
    nombreIdioma: "Castellano",

    comun: {
      saltar: "Saltar al contenido",
      inicio: "Invigilans",
      menuAria: "Secciones",
      idiomas: "Idioma",
      cargando: "Cargando…",
      errorDatos: "No se han podido cargar los datos de la agenda. Vuelve a intentarlo dentro de un rato.",
      actualizado: "Datos actualizados el {fecha}.",
      aviso: "Invigilans orienta y cita las fuentes, pero no sustituye el asesoramiento de una abogada. El texto que vale es el de la fuente oficial.",
      pieLicencia: " · Contenido propio con licencia CC BY-NC-SA 4.0 · Los textos oficiales pertenecen a sus organismos.",
      avisoLegal: "Aviso legal",
      privacidad: "Política de privacidad"
    },

    menu: {
      instituciones: "Instituciones",
      asociaciones: "Asociaciones",
      espana: "España",
      europa: "Europa",
      internacional: "Internacional",
      analisis: "Análisis",
      novedades: "Novedades",
      agenda: "Agenda"
    },

    agenda: {
      tituloPagina: "Agenda · Invigilans",
      titulo: "Agenda",
      intro: "Fechas internacionales, jornadas, concentraciones, formación, congresos y plazos sobre los derechos de las mujeres. Cada cita enlaza con su fuente.",
      proponer: "Proponer un acto",
      proponerNota: "Para entidades. Se abre un formulario de Google. Las propuestas se revisan antes de publicarse.",
      verArchivo: "Archivo de años anteriores →",
      proximasTitulo: "Próximas citas",
      proximasIntro: "Lo que empieza o termina en los próximos {dias} días.",
      proximasVacia: "No hay citas en los próximos {dias} días.",
      proximasVerTodas: "Ver las {n} citas",
      proximasVerMenos: "Ver menos",
      todaTitulo: "Toda la agenda",
      porConfirmarTitulo: "Fecha por confirmar",
      porConfirmarIntro: "Actos anunciados que todavía no tienen día.",
      porConfirmarVacia: "Ninguno con estos filtros."
    },

    archivo: {
      tituloPagina: "Archivo de la agenda · Invigilans",
      titulo: "Archivo de la agenda",
      tituloRango: "Archivo de la agenda, {desde}-{hasta}",
      intro: "Fechas y citas de años anteriores, cada una con su fuente.",
      volver: "← Agenda de este año",
      sinDatos: "El archivo todavía no tiene datos.",
      mostrarMas: "Mostrar más",
      mostrando: "Se muestran las {n} primeras.",
      resultados: { uno: "1 entrada", otros: "{n} entradas" },
      vacia: "No hay entradas con esta búsqueda."
    },

    filtros: {
      titulo: "Filtros",
      resumenMovil: "Filtros y descargas",
      activos: { uno: "1 filtro puesto", otros: "{n} filtros puestos" },
      mes: "Mes",
      todosMeses: "Todos los meses",
      anio: "Año",
      todosAnios: "Todos los años",
      comunidad: "Comunidad autónoma",
      todasComunidades: "Todas",
      tipo: "Tipo",
      todosTipos: "Todos",
      modalidad: "Modalidad",
      todasModalidades: "Todas",
      pasadas: "Mostrar también las citas que ya han pasado",
      buscar: "Buscar",
      buscarAyuda: "Título, entidad, lugar…",
      quitar: "Quitar filtros"
    },

    ambito: {
      etiqueta: "Ámbito",
      internacional: "Internacional",
      estatal: "Ámbito estatal"
    },

    vista: {
      grupo: "Vista",
      lista: "Lista",
      calendario: "Calendario"
    },

    resultados: {
      uno: "1 cita",
      otros: "{n} citas",
      vacia: "No hay citas con estos filtros.",
      pasadasOcultas: { uno: "1 cita pasada oculta", otros: "{n} citas pasadas ocultas" }
    },

    descargas: {
      etiqueta: "Descargar lo que muestran los filtros:",
      ics: "Calendario (.ics)",
      csv: "Tabla (CSV)",
      nombreArchivo: "agenda-invigilans",
      nombreCalendario: "Agenda de Invigilans"
    },

    calendario: {
      anterior: "Mes anterior",
      siguiente: "Mes siguiente",
      semanaAnterior: "Semana anterior",
      semanaSiguiente: "Semana siguiente",
      semana: "Semana del {inicio} al {fin}",
      sinCitasSemana: "Sin citas esta semana",
      saltarSemana: "Ir a la siguiente semana con citas",
      hoy: "hoy",
      diaCon: { uno: "{fecha}: 1 cita", otros: "{fecha}: {n} citas" },
      masCitas: "+{n} más",
      citasDelDia: "Citas del {fecha}",
      cerrarDia: "Cerrar",
      ayuda: "Pulsa un día marcado para ver sus citas con todos los datos."
    },

    fecha: {
      rango: "Del {inicio} al {fin}",
      hasta: "Hasta el {fin}",
      porConfirmar: "Fecha por confirmar",
      sinDia: "sin día"
    },

    hito: {
      empieza: "Empieza",
      termina: "Termina",
      finPlazo: "Fin del plazo"
    },

    cita: {
      organiza: "Organiza",
      lugar: "Lugar",
      modalidad: "Modalidad",
      fuente: "Fuente",
      verFuente: "Ver la fuente",
      cadaAnio: "Cada año",
      masInfo: "Más información",
      anadir: "Añadir a mi calendario (.ics)",
      anadirDe: "Añadir a mi calendario: {titulo}"
    },

    ics: {
      cierre: "Fin del plazo: {titulo}",
      abierto: "Abierto desde el {fecha}",
      organiza: "Organiza: {valor}",
      modalidad: "Modalidad: {valor}",
      hora: "Hora: {valor}",
      fuente: "Fuente: {valor}"
    },

    tipos: {
      "Fecha internacional": "Fecha internacional",
      "Jornada": "Jornada",
      "Concentración": "Concentración",
      "Formación": "Formación",
      "Congreso": "Congreso",
      "Plazo": "Plazo"
    },

    modalidades: {
      "Presencial": "Presencial",
      "En línea": "En línea",
      "Mixta": "Mixta"
    },

    // Opcional: cómo mostrar cada comunidad en esta lengua.
    // Ejemplo para el catalán:  "Cataluña": "Catalunya"
    comunidades: {}
  }
};
