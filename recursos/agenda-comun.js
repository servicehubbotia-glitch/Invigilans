/* Agenda de Invigilans: piezas comunes a agenda.html y agenda-archivo.html.
   No usa cookies y no envía nada a ningún servidor: solo lee los archivos de
   datos de la propia web. Los filtros elegidos viajan en la dirección de la
   página. Lo único que se anota, y solo mientras dura la visita, es si la
   persona ha preferido la lista al calendario (lo hace agenda.js): esa nota se
   queda en su navegador y se borra sola al cerrar la pestaña. */
(() => {
  "use strict";

  const CONFIG = window.INVIGILANS_CONFIG || {};
  const TEXTOS = window.INVIGILANS_TEXTOS || {};
  const parametros = new URLSearchParams(location.search);

  /* ---------- Idioma y textos ---------- */

  const idiomaPorDefecto = TEXTOS[CONFIG.idioma] ? CONFIG.idioma : "es";
  const idioma = TEXTOS[parametros.get("idioma")] ? parametros.get("idioma") : idiomaPorDefecto;

  const buscar = (objeto, clave) =>
    clave.split(".").reduce((o, k) => (o && typeof o === "object" ? o[k] : undefined), objeto);

  /** Devuelve la frase de recursos/textos.js. Si falta en la lengua elegida, la da en castellano. */
  function t(clave, datos) {
    let frase = buscar(TEXTOS[idioma], clave);
    if (typeof frase !== "string") frase = buscar(TEXTOS.es, clave);
    if (typeof frase !== "string") return clave;
    return datos ? frase.replace(/\{(\w+)\}/g, (todo, k) => (k in datos ? datos[k] : todo)) : frase;
  }

  /** Igual que t(), pero elige singular o plural según n. */
  const tn = (clave, n, datos) => t(clave + (n === 1 ? ".uno" : ".otros"), Object.assign({ n }, datos));

  /** Traduce un valor de los datos (tipo, modalidad, comunidad). */
  function valor(grupo, texto) {
    const propio = TEXTOS[idioma] && TEXTOS[idioma][grupo];
    const base = TEXTOS.es && TEXTOS.es[grupo];
    return (propio && propio[texto]) || (base && base[texto]) || texto;
  }

  const ESTATAL = "España";
  const INTERNACIONAL = "__internacional";
  const etiquetaAmbito = (comunidad) =>
    !comunidad ? t("ambito.internacional") : comunidad === ESTATAL ? t("ambito.estatal") : valor("comunidades", comunidad);

  const TIPOS = Object.keys((TEXTOS.es && TEXTOS.es.tipos) || {});
  const MODALIDADES = Object.keys((TEXTOS.es && TEXTOS.es.modalidades) || {});

  /** Añade ?idioma= a un enlace interno cuando no se está en la lengua por defecto. */
  function conIdioma(ruta) {
    return idioma === idiomaPorDefecto ? ruta : ruta + (ruta.includes("?") ? "&" : "?") + "idioma=" + idioma;
  }

  /** Rellena los textos fijos de la página: data-t="clave" y data-t-attrs="atributo=clave;…". */
  function traducirPagina() {
    document.documentElement.lang = idioma;
    document.querySelectorAll("[data-t]").forEach((e) => { e.textContent = t(e.dataset.t); });
    document.querySelectorAll("[data-t-attrs]").forEach((e) => {
      e.dataset.tAttrs.split(";").forEach((par) => {
        const [atributo, clave] = par.split("=");
        if (atributo && clave) e.setAttribute(atributo.trim(), t(clave.trim()));
      });
    });
    document.querySelectorAll("a[data-interno]").forEach((a) => { a.href = conIdioma(a.getAttribute("href")); });

    const caja = document.getElementById("idiomas");
    const lenguas = Object.keys(TEXTOS);
    if (caja && lenguas.length > 1) {
      caja.setAttribute("aria-label", t("comun.idiomas"));
      lenguas.forEach((codigo) => {
        const a = el("a", null, TEXTOS[codigo].nombreIdioma || codigo);
        const p = new URLSearchParams(location.search);
        if (codigo === idiomaPorDefecto) p.delete("idioma"); else p.set("idioma", codigo);
        const consulta = p.toString();
        a.href = location.pathname + (consulta ? "?" + consulta : "");
        a.lang = codigo;
        a.hreflang = codigo;
        if (codigo === idioma) a.setAttribute("aria-current", "true");
        caja.append(a);
      });
      caja.hidden = false;
    }
  }

  /* ---------- Utilidades de página ---------- */

  function el(etiqueta, clase, texto) {
    const e = document.createElement(etiqueta);
    if (clase) e.className = clase;
    if (texto != null) e.textContent = texto;
    return e;
  }

  const plano = (texto) => (texto || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

  function rellenarSelect(select, opciones, actual) {
    select.replaceChildren(...opciones.map((o) => {
      const opcion = el("option", null, o.texto);
      opcion.value = o.valor;
      return opcion;
    }));
    select.value = opciones.some((o) => o.valor === actual) ? actual : opciones[0].valor;
    return select.value;
  }

  /* ---------- Fechas ---------- */

  const dos = (n) => String(n).padStart(2, "0");
  const aFecha = (iso) => { const [a, m, d] = iso.split("-").map(Number); return new Date(Date.UTC(a, m - 1, d, 12)); };
  const aISO = (fecha) => fecha.toISOString().slice(0, 10);
  const sumarDias = (iso, n) => { const f = aFecha(iso); f.setUTCDate(f.getUTCDate() + n); return aISO(f); };
  const diasEntre = (a, b) => Math.round((aFecha(b) - aFecha(a)) / 86400000);
  /** El día de hoy según el reloj de quien visita la página. */
  function hoy() { const f = new Date(); return f.getFullYear() + "-" + dos(f.getMonth() + 1) + "-" + dos(f.getDate()); }

  const formato = (opciones) => new Intl.DateTimeFormat(idioma, Object.assign({ timeZone: "UTC" }, opciones));
  const F_LARGA = formato({ day: "numeric", month: "long", year: "numeric" });
  const F_DIA_MES = formato({ day: "numeric", month: "long" });
  const F_MES_ANIO = formato({ month: "long", year: "numeric" });
  const F_MES_CORTO = formato({ month: "short" });
  const F_SEMANA_CORTO = formato({ weekday: "short" });
  const F_SEMANA_LARGO = formato({ weekday: "long" });
  const F_DIA_COMPLETO = formato({ weekday: "long", day: "numeric", month: "long" });

  const mayuscula = (texto) => texto.charAt(0).toLocaleUpperCase(idioma) + texto.slice(1);
  const fechaLarga = (iso) => F_LARGA.format(aFecha(iso));
  const nombreMes = (mes) => mayuscula(F_MES_ANIO.format(aFecha(mes + "-01")));
  const diaMes = (iso) => F_DIA_MES.format(aFecha(iso));
  const diaCompleto = (iso) => mayuscula(F_DIA_COMPLETO.format(aFecha(iso)));
  const mesCorto = (iso) => F_MES_CORTO.format(aFecha(iso)).replace(".", "");
  /** Lunes de la semana a la que pertenece un día. */
  const lunesDe = (iso) => sumarDias(iso, -((aFecha(iso).getUTCDay() + 6) % 7));

  /** Prepara una entrada de los datos para trabajar con ella. */
  function preparar(cita) {
    const c = Object.assign({}, cita);
    c.ini = c.fecha_inicio || "";
    c.fin = c.fecha_fin || "";
    c.desde = c.ini || c.fin;
    c.hasta = c.fin || c.ini;
    c.dias = c.ini && c.fin ? diasEntre(c.ini, c.fin) + 1 : 1;
    return c;
  }

  /** Días en que una cita aparece en el calendario.
      Las de hasta una semana, todos sus días. Las más largas, solo el día que
      empiezan y el día que terminan. Las que solo tienen cierre, ese día. */
  function hitos(c) {
    if (!c.desde) return [];
    if (!c.ini) return [{ fecha: c.fin, papel: "fin" }];
    if (!c.fin || c.fin === c.ini) return [{ fecha: c.ini, papel: "dia" }];
    if (c.dias <= 7) {
      return Array.from({ length: c.dias }, (_, i) => ({ fecha: sumarDias(c.ini, i), papel: "dia" }));
    }
    return [{ fecha: c.ini, papel: "inicio" }, { fecha: c.fin, papel: "fin" }];
  }

  const textoHito = (c, papel) =>
    papel === "inicio" ? t("hito.empieza")
      : papel === "fin" ? (c.tipo === "Plazo" ? t("hito.finPlazo") : t("hito.termina"))
        : "";

  function textoFecha(c) {
    let texto;
    if (!c.desde) return t("fecha.porConfirmar");
    if (!c.ini) texto = t("fecha.hasta", { fin: fechaLarga(c.fin) });
    else if (!c.fin || c.fin === c.ini) texto = fechaLarga(c.ini);
    else {
      const mismoAnio = c.ini.slice(0, 4) === c.fin.slice(0, 4);
      texto = t("fecha.rango", {
        inicio: mismoAnio ? F_DIA_MES.format(aFecha(c.ini)) : fechaLarga(c.ini),
        fin: fechaLarga(c.fin)
      });
    }
    return c.hora ? texto + " · " + c.hora : texto;
  }

  /* ---------- Filtros ---------- */

  function pasaFiltros(c, f) {
    if (f.comunidad === INTERNACIONAL ? c.comunidad !== "" : f.comunidad && c.comunidad !== f.comunidad) return false;
    if (f.tipo && c.tipo !== f.tipo) return false;
    if (f.modalidad && c.modalidad !== f.modalidad) return false;
    return true;
  }

  function opcionesComunidad(citas) {
    const nombres = new Set(citas.map((c) => c.comunidad));
    const opciones = [{ valor: "", texto: t("filtros.todasComunidades") }];
    if (nombres.has("")) opciones.push({ valor: INTERNACIONAL, texto: t("ambito.internacional") });
    if (nombres.has(ESTATAL)) opciones.push({ valor: ESTATAL, texto: t("ambito.estatal") });
    [...nombres].filter((n) => n && n !== ESTATAL)
      .map((n) => ({ valor: n, texto: valor("comunidades", n) }))
      .sort((a, b) => a.texto.localeCompare(b.texto, idioma))
      .forEach((o) => opciones.push(o));
    return opciones;
  }

  const opcionesTipo = () =>
    [{ valor: "", texto: t("filtros.todosTipos") }].concat(TIPOS.map((v) => ({ valor: v, texto: valor("tipos", v) })));
  const opcionesModalidad = () =>
    [{ valor: "", texto: t("filtros.todasModalidades") }].concat(MODALIDADES.map((v) => ({ valor: v, texto: valor("modalidades", v) })));

  /* ---------- Tarjeta de una cita ---------- */

  function insignia(fecha) {
    const caja = el("div", "dia");
    caja.setAttribute("aria-hidden", "true");
    if (fecha) {
      const f = aFecha(fecha);
      caja.append(el("b", null, f.getUTCDate()),
        el("span", null, F_MES_CORTO.format(f).replace(".", "") + " " + fecha.slice(2, 4)));
    } else {
      caja.append(el("b", null, "?"), el("span", null, t("fecha.sinDia")));
    }
    return caja;
  }

  /** Crea el <li> de una cita.
      opciones: nivel (2-6, nivel del título), fecha (día que se destaca),
      papel ("inicio" | "fin"), conCalendario (botón .ics) y plegada
      (solo el título y las etiquetas; el resto se abre al pulsar). */
  function tarjeta(c, opciones) {
    const o = Object.assign({ nivel: 3, fecha: c.desde, papel: "", conCalendario: true, plegada: false }, opciones);

    const cuando = el("p", "cita-fecha");
    if (c.desde) {
      const tiempo = el("time", null, textoFecha(c));
      tiempo.dateTime = c.desde;
      cuando.append(tiempo);
    } else {
      cuando.textContent = textoFecha(c);
    }

    const chips = el(o.plegada ? "span" : "p", "cita-chips");
    const hito = textoHito(c, o.papel);
    if (hito) chips.append(el("span", "chip chip-hito", hito));
    chips.append(el("span", "chip", valor("tipos", c.tipo)));
    if (c.recurrente) chips.append(el("span", "chip chip-anual", t("cita.cadaAnio")));

    const datos = el("dl", "cita-datos");
    const dato = (etiqueta, contenido) => {
      if (!contenido) return;
      const fila = el("div");
      const dd = el("dd");
      dd.append(contenido);
      fila.append(el("dt", null, etiqueta), dd);
      datos.append(fila);
    };
    dato(t("cita.organiza"), c.organiza);
    dato(t("cita.lugar"), c.lugar);
    dato(t("ambito.etiqueta"), etiquetaAmbito(c.comunidad));
    dato(t("cita.modalidad"), c.modalidad && valor("modalidades", c.modalidad));
    if (c.enlace) {
      const a = el("a", null, c.fuente || t("cita.verFuente"));
      a.href = c.enlace;
      a.rel = "noopener noreferrer";
      dato(t("cita.fuente"), a);
    } else {
      dato(t("cita.fuente"), c.fuente);
    }

    let boton = null;
    if (o.conCalendario && c.desde) {
      boton = el("button", "boton-sec boton-chico", t("cita.anadir"));
      boton.type = "button";
      boton.setAttribute("aria-label", t("cita.anadirDe", { titulo: c.titulo }));
      boton.addEventListener("click", () => descargarICS([c], nombreArchivo(c.titulo)));
    }

    if (o.plegada) {
      const li = el("li", "cita cita-plegada");
      const plegable = el("details", "cita-det");
      const resumen = el("summary");
      resumen.append(el("span", "cita-tit", c.titulo));
      if (c.hora) chips.prepend(el("span", "cita-hora", c.hora));
      resumen.append(chips);
      const dentro = el("div", "cita-dentro");
      dentro.append(cuando, datos);
      if (c.notas) dentro.append(el("p", "cita-nota", c.notas));
      if (boton) dentro.append(boton);
      plegable.append(resumen, dentro);
      li.append(plegable);
      return li;
    }

    const li = el("li", "cita");
    const cuerpo = el("div", "cita-cuerpo");
    cuerpo.append(el("h" + o.nivel, "cita-tit", c.titulo), cuando, chips, datos);
    if (c.notas) {
      const mas = el("details", "cita-mas");
      mas.append(el("summary", null, t("cita.masInfo")), el("p", null, c.notas));
      cuerpo.append(mas);
    }
    if (boton) cuerpo.append(boton);
    li.append(insignia(o.fecha), cuerpo);
    return li;
  }

  /* ---------- Descargas: .ics y CSV ---------- */

  const COLUMNAS = ["fecha_inicio", "fecha_fin", "hora", "titulo", "tipo", "organiza", "lugar",
    "comunidad", "modalidad", "enlace", "fuente", "recurrente", "notas"];

  const nombreArchivo = (texto) =>
    "invigilans-" + (plano(texto).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50) || "cita");

  function descargar(nombre, tipo, contenido) {
    const url = URL.createObjectURL(new Blob([contenido], { type: tipo }));
    const a = el("a");
    a.href = url;
    a.download = nombre;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const icsTexto = (s) => String(s).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

  /** Las líneas de un .ics no pueden pasar de 75 bytes: se parten y continúan con un espacio. */
  function icsPlegar(linea) {
    const codificador = new TextEncoder();
    let salida = "", tramo = "", bytes = 0;
    for (const caracter of linea) {
      const b = codificador.encode(caracter).length;
      if (bytes + b > 75) { salida += tramo + "\r\n "; tramo = ""; bytes = 1; }
      tramo += caracter;
      bytes += b;
    }
    return salida + tramo;
  }

  /** Identificador estable de cada cita, para que al volver a importarla no se duplique. */
  function huella(texto) {
    let a = 0x811c9dc5, b = 0x01000193;
    for (let i = 0; i < texto.length; i++) {
      a = Math.imul(a ^ texto.charCodeAt(i), 0x01000193) >>> 0;
      b = Math.imul(b ^ texto.charCodeAt(i), 0x85ebca6b) >>> 0;
    }
    return a.toString(16).padStart(8, "0") + b.toString(16).padStart(8, "0");
  }

  const sinGuiones = (iso) => iso.replace(/-/g, "");
  const HORA = /^(\d{1,2})[:.](\d{2})(?:\s*[–—-]\s*(\d{1,2})[:.](\d{2}))?/;

  function eventoICS(c, sello) {
    const lineas = ["BEGIN:VEVENT", "UID:" + huella([c.titulo, c.desde, c.hasta, c.lugar].join("|")) + "@invigilans.org", "DTSTAMP:" + sello];
    const detalle = [];
    let resumen = c.titulo;
    const hora = HORA.exec((c.hora || "").trim());
    const unSoloDia = !c.ini || !c.fin || c.ini === c.fin;

    if (c.tipo === "Plazo" && c.fin && c.fin !== c.ini) {
      // De un plazo, lo que hay que apuntar es el día en que se cierra.
      resumen = t("ics.cierre", { titulo: c.titulo });
      lineas.push("DTSTART;VALUE=DATE:" + sinGuiones(c.fin), "DTEND;VALUE=DATE:" + sinGuiones(sumarDias(c.fin, 1)));
      if (c.ini) detalle.push(t("ics.abierto", { fecha: fechaLarga(c.ini) }));
    } else if (unSoloDia && hora) {
      // Hora local del lugar del acto, sin zona horaria.
      const dia = sinGuiones(c.desde);
      const empieza = dos(hora[1]) + hora[2];
      lineas.push("DTSTART:" + dia + "T" + empieza + "00");
      const acaba = hora[3] ? dos(hora[3]) + hora[4] : "";
      lineas.push(acaba > empieza ? "DTEND:" + dia + "T" + acaba + "00" : "DURATION:PT1H");
    } else {
      lineas.push("DTSTART;VALUE=DATE:" + sinGuiones(c.desde), "DTEND;VALUE=DATE:" + sinGuiones(sumarDias(c.hasta, 1)));
      if (c.hora) detalle.push(t("ics.hora", { valor: c.hora }));
    }

    if (c.organiza) detalle.push(t("ics.organiza", { valor: c.organiza }));
    if (c.modalidad) detalle.push(t("ics.modalidad", { valor: valor("modalidades", c.modalidad) }));
    if (c.notas) detalle.push(c.notas);
    if (c.fuente || c.enlace) detalle.push(t("ics.fuente", { valor: [c.fuente, c.enlace].filter(Boolean).join(" · ") }));

    lineas.push("SUMMARY:" + icsTexto(resumen));
    if (c.lugar) lineas.push("LOCATION:" + icsTexto(c.lugar));
    if (detalle.length) lineas.push("DESCRIPTION:" + icsTexto(detalle.join("\n")));
    if (c.enlace) lineas.push("URL:" + c.enlace);
    lineas.push("END:VEVENT");
    return lineas;
  }

  function crearICS(citas) {
    const sello = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
    let lineas = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Invigilans//Agenda//ES", "CALSCALE:GREGORIAN",
      "METHOD:PUBLISH", "X-WR-CALNAME:" + icsTexto(t("descargas.nombreCalendario"))];
    citas.filter((c) => c.desde).forEach((c) => { lineas = lineas.concat(eventoICS(c, sello)); });
    lineas.push("END:VCALENDAR");
    return lineas.map(icsPlegar).join("\r\n") + "\r\n";
  }

  const descargarICS = (citas, nombre) => descargar(nombre + ".ics", "text/calendar;charset=utf-8", crearICS(citas));

  function crearCSV(citas) {
    const celda = (texto) => {
      let s = String(texto == null ? "" : texto);
      // Evita que una hoja de cálculo tome el texto por una fórmula.
      if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
      return '"' + s.replace(/"/g, '""') + '"';
    };
    const filas = [COLUMNAS.map(celda).join(",")].concat(citas.map((c) => COLUMNAS.map((k) => celda(c[k])).join(",")));
    return "\ufeff" + filas.join("\r\n") + "\r\n";
  }

  const descargarCSV = (citas, nombre) => descargar(nombre + ".csv", "text/csv;charset=utf-8", crearCSV(citas));

  /* ---------- Datos ---------- */

  async function cargar(cual) {
    const ruta = (CONFIG.datos && CONFIG.datos[cual]) || (cual === "historico" ? "/datos/agenda_historico.json" : "/datos/agenda.json");
    const respuesta = await fetch(ruta);
    if (!respuesta.ok) throw new Error("No se pudo leer " + ruta);
    const datos = await respuesta.json();
    return {
      actualizado: datos.actualizado || "",
      citas: (datos.citas || []).map(preparar),
      porConfirmar: (datos.por_confirmar || []).map(preparar)
    };
  }

  window.InvigilansAgenda = {
    CONFIG, idioma, parametros, t, tn, valor, el, plano, traducirPagina, conIdioma, rellenarSelect,
    hoy, sumarDias, aFecha, fechaLarga, nombreMes, diaMes, diaCompleto, mesCorto, lunesDe, mayuscula, F_SEMANA_CORTO, F_SEMANA_LARGO,
    hitos, textoHito, pasaFiltros, opcionesComunidad, opcionesTipo, opcionesModalidad,
    tarjeta, descargarICS, descargarCSV, crearICS, crearCSV, cargar, INTERNACIONAL, TIPOS, MODALIDADES
  };
})();
