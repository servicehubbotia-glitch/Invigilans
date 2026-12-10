/* Agenda de Invigilans: página agenda.html.
   Próximas citas, calendario (por meses en pantallas anchas y por semanas en el
   móvil), lista con buscador, filtros, descargas y «Fecha por confirmar». */
(() => {
  "use strict";

  const A = window.InvigilansAgenda;
  const { t, tn, el } = A;
  const $ = (id) => document.getElementById(id);

  const PROXIMAS_VISIBLES = 5;
  const CITAS_POR_CASILLA = 3;
  // En pantallas estrechas los títulos no caben en la cuadrícula del mes: se muestra la semana.
  const estrecho = window.matchMedia("(max-width: 1000px)");
  // En el móvil los filtros y las descargas se pliegan para que el calendario quede arriba.
  const movil = window.matchMedia("(max-width: 700px)");
  const estado = { vista: "calendario", mes: "", semana: "", comunidad: "", tipo: "", modalidad: "", q: "", pasadas: false, dia: "" };
  const hoy = A.hoy();
  let citas = [];
  let porConfirmar = [];
  let meses = [];
  let mesesConCitas = new Set();
  let proximasAbiertas = false;

  /* ---------- Vista elegida: se recuerda solo durante la visita ----------
     Si alguien pasa a la lista, se anota en su propio navegador (sessionStorage)
     para que siga en la lista mientras navega. Se borra al cerrar la pestaña y
     no se envía a ningún sitio. */

  const CLAVE_VISTA = "invigilans-agenda-vista";
  function recordarVista(vista) {
    try {
      if (vista === "lista") sessionStorage.setItem(CLAVE_VISTA, "lista");
      else sessionStorage.removeItem(CLAVE_VISTA);
    } catch (error) { /* sin almacenamiento disponible: simplemente no se recuerda */ }
  }
  function vistaRecordada() {
    try { return sessionStorage.getItem(CLAVE_VISTA) === "lista" ? "lista" : ""; } catch (error) { return ""; }
  }

  /* ---------- Dirección de la página: guarda los filtros para poder compartirlos ---------- */

  function leerDireccion() {
    const p = A.parametros;
    const vista = p.get("vista");
    estado.vista = vista === "lista" || vista === "calendario" ? vista : (vistaRecordada() || "calendario");
    ["mes", "comunidad", "tipo", "modalidad", "q"].forEach((k) => { estado[k] = p.get(k) || ""; });
    estado.pasadas = p.get("pasadas") === "1";
  }

  function escribirDireccion() {
    const p = new URLSearchParams();
    if (A.parametros.get("idioma")) p.set("idioma", A.parametros.get("idioma"));
    const enLista = estado.vista === "lista";
    if (enLista) p.set("vista", "lista");
    ["mes", "comunidad", "tipo", "modalidad"].forEach((k) => { if (estado[k]) p.set(k, estado[k]); });
    if (enLista && estado.q) p.set("q", estado.q);
    if (enLista && estado.pasadas) p.set("pasadas", "1");
    const consulta = p.toString();
    history.replaceState(null, "", location.pathname + (consulta ? "?" + consulta : ""));
  }

  /* ---------- Qué citas se muestran ---------- */

  const enSemana = () => estado.vista === "calendario" && estrecho.matches;

  /** El buscador solo actúa en la lista. */
  function coincideTexto(c) {
    if (estado.vista !== "lista" || !estado.q) return true;
    return A.plano(estado.q).split(/\s+/).filter(Boolean).every((palabra) => c.texto.includes(palabra));
  }
  const pasa = (c) => A.pasaFiltros(c, estado) && coincideTexto(c);
  const filtradas = () => citas.filter(pasa);
  const porFecha = (a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : a.c.titulo.localeCompare(b.c.titulo, A.idioma));

  /** Citas que empiezan, terminan o se celebran entre dos días (ambos incluidos). */
  function entre(desde, hasta) {
    const elementos = [];
    filtradas().forEach((c) => {
      const hito = A.hitos(c).find((h) => h.fecha >= desde && h.fecha <= hasta);
      if (hito) elementos.push({ c, fecha: hito.fecha, papel: hito.papel });
    });
    return elementos.sort(porFecha);
  }
  const ultimoDia = (mes) => { const [a, m] = mes.split("-").map(Number); return mes + "-" + new Date(Date.UTC(a, m, 0, 12)).getUTCDate(); };
  const delMes = (mes) => entre(mes + "-01", ultimoDia(mes));
  const deSemana = (lunes) => entre(lunes, A.sumarDias(lunes, 6));

  /** Toda la agenda, cada cita una vez, en su fecha principal. */
  function todas() {
    const elementos = [];
    let ocultas = 0;
    filtradas().forEach((c) => {
      if (!estado.pasadas && c.hasta < hoy) { ocultas++; return; }
      elementos.push({ c, fecha: c.clave, papel: c.clave === c.ini ? "" : "fin" });
    });
    return { elementos: elementos.sort(porFecha), ocultas };
  }

  /** Lo que se ve ahora mismo con los filtros (sin contar el día elegido en el calendario). */
  function visibles() {
    if (enSemana()) return { elementos: deSemana(estado.semana), ocultas: 0 };
    if (estado.vista === "calendario" || estado.mes) return { elementos: delMes(estado.mes), ocultas: 0 };
    return todas();
  }

  /** El mes actual si tiene citas; si no, el primero que las tenga a partir de hoy. */
  function mesPorDefecto() {
    const actual = hoy.slice(0, 7);
    const conCitas = meses.filter((m) => mesesConCitas.has(m));
    if (conCitas.includes(actual)) return actual;
    return conCitas.find((m) => m > actual) || conCitas[conCitas.length - 1] || (meses.includes(actual) ? actual : meses[0]);
  }

  /* ---------- Semanas (calendario en el móvil) ---------- */

  const primeraSemana = () => A.lunesDe(meses[0] + "-01");
  const ultimaSemana = () => A.lunesDe(ultimoDia(meses[meses.length - 1]));
  const tocaMes = (lunes, mes) => lunes.slice(0, 7) === mes || A.sumarDias(lunes, 6).slice(0, 7) === mes;

  /** Semana con que se abre un mes: la del primer día con citas (desde hoy, si es el mes actual). */
  function semanaPara(mes) {
    const dias = delMes(mes).map((e) => e.fecha);
    const esActual = hoy.startsWith(mes);
    const dia = (esActual ? dias.find((d) => d >= hoy) : dias[0]) || (esActual ? hoy : mes + "-01");
    return A.lunesDe(dia);
  }

  function siguienteSemanaConCitas(lunes) {
    const semanas = new Set();
    filtradas().forEach((c) => A.hitos(c).forEach((h) => semanas.add(A.lunesDe(h.fecha))));
    return [...semanas].sort().find((s) => s > lunes && s <= ultimaSemana()) || "";
  }

  function irASemana(lunes) {
    if (lunes < primeraSemana() || lunes > ultimaSemana()) return;
    estado.semana = lunes;
    if (!tocaMes(lunes, estado.mes)) {
      const mesDelLunes = lunes.slice(0, 7);
      estado.mes = meses.includes(mesDelLunes) ? mesDelLunes : A.sumarDias(lunes, 6).slice(0, 7);
    }
    pintar();
  }

  /* ---------- Próximas citas ---------- */

  function pintarProximas() {
    const dias = Number(A.CONFIG.diasProximas) > 0 ? Number(A.CONFIG.diasProximas) : 30;
    const limite = A.sumarDias(hoy, dias);
    const dentro = (f) => f >= hoy && f <= limite;
    const elementos = [];
    citas.forEach((c) => {
      if (c.ini && dentro(c.ini)) elementos.push({ c, fecha: c.ini, papel: c.dias > 7 ? "inicio" : "" });
      else if (c.fin && dentro(c.fin) && (!c.ini || c.ini < hoy)) elementos.push({ c, fecha: c.fin, papel: "fin" });
    });
    elementos.sort(porFecha);

    $("proximas-intro").textContent = elementos.length
      ? t("agenda.proximasIntro", { dias })
      : t("agenda.proximasVacia", { dias });

    const lista = $("proximas-lista");
    const mostrar = proximasAbiertas ? elementos : elementos.slice(0, PROXIMAS_VISIBLES);
    lista.replaceChildren(...mostrar.map((e) => A.tarjeta(e.c, { nivel: 3, fecha: e.fecha, papel: e.papel })));

    const boton = $("proximas-mas");
    boton.hidden = elementos.length <= PROXIMAS_VISIBLES;
    boton.textContent = proximasAbiertas ? t("agenda.proximasVerMenos") : t("agenda.proximasVerTodas", { n: elementos.length });
    boton.setAttribute("aria-expanded", String(proximasAbiertas));
  }

  /* ---------- Lista ---------- */

  function pintarLista(elementos) {
    const caja = $("vista-lista");
    caja.replaceChildren();
    if (!elementos.length) {
      caja.append(el("p", "vacio", t("resultados.vacia")));
      return;
    }
    let mesActual = "";
    let ul = null;
    elementos.forEach((e) => {
      const mes = e.fecha.slice(0, 7);
      if (mes !== mesActual) {
        mesActual = mes;
        caja.append(el("h3", "mes-tit", A.nombreMes(mes)));
        ul = el("ul", "citas");
        caja.append(ul);
      }
      ul.append(A.tarjeta(e.c, { nivel: 4, fecha: e.fecha, papel: e.papel }));
    });
  }

  /* ---------- Calendario por meses ---------- */

  /** Citas de cada día del periodo: fecha → [{ c, papel }]. */
  function citasPorDia(desde, hasta) {
    const porDia = new Map();
    filtradas().forEach((c) => A.hitos(c).forEach((h) => {
      if (h.fecha < desde || h.fecha > hasta) return;
      if (!porDia.has(h.fecha)) porDia.set(h.fecha, []);
      porDia.get(h.fecha).push({ c, papel: h.papel });
    }));
    return porDia;
  }

  function pintarMes() {
    const mes = estado.mes;
    const diasDelMes = Number(ultimoDia(mes).slice(8));
    const hueco = (A.aFecha(mes + "-01").getUTCDay() + 6) % 7; // la semana empieza en lunes
    const porDia = citasPorDia(mes + "-01", ultimoDia(mes));

    $("cal-titulo").textContent = A.nombreMes(mes);
    const indice = meses.indexOf(mes);
    $("mes-ant").disabled = indice <= 0;
    $("mes-sig").disabled = indice < 0 || indice >= meses.length - 1;

    const cabecera = el("tr");
    for (let i = 0; i < 7; i++) {
      const lunes = new Date(Date.UTC(2024, 0, 1 + i, 12)); // el 1 de enero de 2024 fue lunes
      const th = el("th");
      th.scope = "col";
      const corto = el("span", null, A.F_SEMANA_CORTO.format(lunes).replace(".", ""));
      corto.setAttribute("aria-hidden", "true");
      th.append(corto, el("span", "oculto", A.F_SEMANA_LARGO.format(lunes)));
      cabecera.append(th);
    }
    const thead = el("thead");
    thead.append(cabecera);

    const tbody = el("tbody");
    let fila = el("tr");
    for (let i = 0; i < hueco; i++) fila.append(el("td", "fuera"));
    for (let dia = 1; dia <= diasDelMes; dia++) {
      const fecha = mes + "-" + String(dia).padStart(2, "0");
      const td = el("td");
      const delDia = porDia.get(fecha) || [];
      const esHoy = fecha === hoy;
      if (esHoy) td.className = "hoy";

      const numero = el("span", "cal-num", dia);
      if (esHoy) numero.append(el("span", "cal-hoy", " " + t("calendario.hoy")));

      if (delDia.length) {
        const boton = el("button", "cal-dia");
        boton.type = "button";
        boton.dataset.fecha = fecha;
        boton.setAttribute("aria-pressed", String(estado.dia === fecha));
        boton.setAttribute("aria-label",
          tn("calendario.diaCon", delDia.length, { fecha: A.fechaLarga(fecha) }) + (esHoy ? " (" + t("calendario.hoy") + ")" : ""));
        numero.setAttribute("aria-hidden", "true");
        boton.append(numero);
        const titulos = el("span", "cal-titulos");
        titulos.setAttribute("aria-hidden", "true");
        delDia.slice(0, CITAS_POR_CASILLA).forEach((e) => {
          const hito = A.textoHito(e.c, e.papel);
          const linea = el("span", "cal-t");
          if (hito) linea.append(el("b", null, hito + ": "));
          linea.append(e.c.titulo);
          titulos.append(linea);
        });
        if (delDia.length > CITAS_POR_CASILLA) {
          titulos.append(el("span", "cal-mas", t("calendario.masCitas", { n: delDia.length - CITAS_POR_CASILLA })));
        }
        boton.append(titulos);
        boton.addEventListener("click", () => {
          estado.dia = estado.dia === fecha ? "" : fecha;
          pintarMes();
          pintarPanel(true);
        });
        td.append(boton);
      } else {
        td.append(numero);
      }
      fila.append(td);
      if ((hueco + dia) % 7 === 0) { tbody.append(fila); fila = el("tr"); }
    }
    if (fila.children.length) {
      while (fila.children.length < 7) fila.append(el("td", "fuera"));
      tbody.append(fila);
    }
    $("cal-tabla").replaceChildren(thead, tbody);
  }

  /** Debajo del mes: las citas del día que se ha pulsado, con todos sus datos. */
  function pintarPanel(mueveFoco) {
    const delMesActual = delMes(estado.mes).length;
    $("cal-ayuda").hidden = Boolean(estado.dia) || !delMesActual;
    $("cal-vacio").hidden = delMesActual > 0;
    $("cal-panel").hidden = !estado.dia;
    if (!estado.dia) { $("cal-panel-lista").replaceChildren(); return; }
    const titulo = $("cal-panel-tit");
    titulo.textContent = t("calendario.citasDelDia", { fecha: A.fechaLarga(estado.dia) });
    $("cal-panel-lista").replaceChildren(
      ...entre(estado.dia, estado.dia).map((e) => A.tarjeta(e.c, { nivel: 4, fecha: e.fecha, papel: e.papel })));
    if (mueveFoco) titulo.focus();
  }

  /* ---------- Calendario por semanas (móvil) ---------- */

  function pintarSemana() {
    const lunes = estado.semana;
    const dias = Array.from({ length: 7 }, (_, i) => A.sumarDias(lunes, i));
    const domingo = dias[6];
    const porDia = citasPorDia(lunes, domingo);

    $("cal-titulo").textContent = t("calendario.semana", {
      inicio: lunes.slice(0, 4) === domingo.slice(0, 4) ? A.diaMes(lunes) : A.fechaLarga(lunes),
      fin: A.fechaLarga(domingo)
    });
    $("mes-ant").disabled = lunes <= primeraSemana();
    $("mes-sig").disabled = lunes >= ultimaSemana();

    $("cal-semana").replaceChildren(...dias.map((fecha) => {
      const delDia = porDia.get(fecha) || [];
      const esHoy = fecha === hoy;
      const li = el("li", "sem-dia" + (esHoy ? " hoy" : "") + (delDia.length ? " con-citas" : ""));

      const cabecera = el("h4", "sem-fecha");
      const f = A.aFecha(fecha);
      const visible = el("span");
      visible.setAttribute("aria-hidden", "true");
      visible.append(
        el("span", "sem-sem", A.F_SEMANA_CORTO.format(f).replace(".", "")),
        el("span", "sem-num", f.getUTCDate()),
        el("span", "sem-mes", A.mesCorto(fecha))
      );
      if (esHoy) visible.append(el("span", "sem-hoy", t("calendario.hoy")));
      cabecera.append(visible, el("span", "oculto", A.diaCompleto(fecha) + (esHoy ? " (" + t("calendario.hoy") + ")" : "")));
      li.append(cabecera);

      if (delDia.length) {
        const ul = el("ul", "sem-citas");
        delDia.forEach((e) => ul.append(A.tarjeta(e.c, { plegada: true, papel: e.papel })));
        li.append(ul);
      } else {
        li.append(el("p", "sem-nada", t("calendario.sinCitasDia")));
      }
      return li;
    }));

    const siguiente = porDia.size ? "" : siguienteSemanaConCitas(lunes);
    $("sem-vacia").hidden = porDia.size > 0;
    $("sem-saltar").hidden = !siguiente;
    $("sem-saltar").dataset.semana = siguiente;
  }

  /* ---------- Fecha por confirmar ---------- */

  function pintarPorConfirmar() {
    const seccion = $("por-confirmar");
    seccion.hidden = porConfirmar.length === 0;
    if (!porConfirmar.length) return [];
    const elementos = porConfirmar.filter(pasa);
    $("por-confirmar-lista").replaceChildren(...elementos.map((c) => A.tarjeta(c, { nivel: 3, fecha: "", conCalendario: false })));
    $("por-confirmar-vacio").hidden = elementos.length > 0;
    return elementos;
  }

  /* ---------- Pintar todo ---------- */

  function pintar() {
    const enCalendario = estado.vista === "calendario";
    if (enCalendario && !estado.mes) estado.mes = mesPorDefecto();
    if (!enCalendario || (estado.dia && !estado.dia.startsWith(estado.mes))) estado.dia = "";
    const semanal = enSemana();
    if (!semanal) estado.semana = "";
    else if (!estado.semana || !tocaMes(estado.semana, estado.mes)) estado.semana = semanaPara(estado.mes);
    if (semanal) estado.dia = "";

    // Controles
    $("f-mes").value = estado.mes;
    $("f-mes").querySelector('option[value=""]').disabled = enCalendario;
    $("f-comunidad").value = estado.comunidad;
    $("f-tipo").value = estado.tipo;
    $("f-modalidad").value = estado.modalidad;
    $("f-pasadas").checked = estado.pasadas;
    $("f-q-caja").hidden = enCalendario;
    $("f-pasadas-caja").hidden = enCalendario || Boolean(estado.mes);
    $("ver-calendario").setAttribute("aria-pressed", String(enCalendario));
    $("ver-lista").setAttribute("aria-pressed", String(!enCalendario));
    $("vista-lista").hidden = enCalendario;
    $("vista-calendario").hidden = !enCalendario;
    $("cal-mes").hidden = semanal;
    $("cal-sem").hidden = !semanal;
    const rotulos = semanal
      ? { ant: "calendario.semanaAnterior", sig: "calendario.semanaSiguiente" }
      : { ant: "calendario.anterior", sig: "calendario.siguiente" };
    ["ant", "sig"].forEach((lado) => {
      $("mes-" + lado).setAttribute("aria-label", t(rotulos[lado]));
      $("mes-" + lado + "-texto").textContent = t(rotulos[lado]);
    });

    const puestos = [estado.comunidad, estado.tipo, estado.modalidad, !enCalendario && estado.mes, !enCalendario && estado.q, !enCalendario && estado.pasadas].filter(Boolean).length;
    $("filtros-resumen").textContent = t("filtros.resumenMovil") + (puestos ? " · " + tn("filtros.activos", puestos) : "");

    const { elementos, ocultas } = visibles();
    $("cuenta").textContent = tn("resultados", elementos.length)
      + (ocultas ? " · " + tn("resultados.pasadasOcultas", ocultas) : "");

    if (semanal) pintarSemana();
    else if (enCalendario) { pintarMes(); pintarPanel(false); }
    else pintarLista(elementos);

    const sinFecha = pintarPorConfirmar();
    $("bajar-ics").disabled = elementos.length === 0;
    $("bajar-csv").disabled = elementos.length + sinFecha.length === 0;
    escribirDireccion();
  }

  /* ---------- Arranque ---------- */

  function prepararControles() {
    estado.mes = A.rellenarSelect($("f-mes"),
      [{ valor: "", texto: t("filtros.todosMeses") }].concat(meses.map((m) => ({ valor: m, texto: A.nombreMes(m) }))), estado.mes);
    estado.comunidad = A.rellenarSelect($("f-comunidad"), A.opcionesComunidad(citas.concat(porConfirmar)), estado.comunidad);
    estado.tipo = A.rellenarSelect($("f-tipo"), A.opcionesTipo(), estado.tipo);
    estado.modalidad = A.rellenarSelect($("f-modalidad"), A.opcionesModalidad(), estado.modalidad);
    $("f-q").value = estado.q;

    [["f-mes", "mes"], ["f-comunidad", "comunidad"], ["f-tipo", "tipo"], ["f-modalidad", "modalidad"]].forEach(([id, clave]) => {
      $(id).addEventListener("change", (ev) => {
        estado[clave] = ev.target.value;
        if (clave === "mes") { estado.dia = ""; estado.semana = ""; }
        pintar();
      });
    });
    let espera = 0;
    $("f-q").addEventListener("input", (ev) => {
      clearTimeout(espera);
      espera = setTimeout(() => { estado.q = ev.target.value.trim(); pintar(); }, 200);
    });
    $("f-pasadas").addEventListener("change", (ev) => { estado.pasadas = ev.target.checked; pintar(); });
    $("f-quitar").addEventListener("click", () => {
      Object.assign(estado, {
        comunidad: "", tipo: "", modalidad: "", q: "", pasadas: false, dia: "", semana: "",
        mes: estado.vista === "calendario" ? mesPorDefecto() : ""
      });
      $("f-q").value = "";
      pintar();
    });
    $("filtros").addEventListener("submit", (ev) => ev.preventDefault());

    const cambiarVista = (vista) => {
      if (vista === estado.vista) return;
      estado.vista = vista;
      // La lista se abre con toda la agenda y con el buscador a la vista.
      if (vista === "lista") { estado.mes = ""; $("filtros-plegable").open = true; }
      recordarVista(vista);
      pintar();
    };
    $("ver-calendario").addEventListener("click", () => cambiarVista("calendario"));
    $("ver-lista").addEventListener("click", () => cambiarVista("lista"));

    const moverMes = (paso) => {
      const destino = meses[meses.indexOf(estado.mes) + paso];
      if (destino) { estado.mes = destino; estado.dia = ""; pintar(); }
    };
    const mover = (paso) => (enSemana() ? irASemana(A.sumarDias(estado.semana, 7 * paso)) : moverMes(paso));
    $("mes-ant").addEventListener("click", () => mover(-1));
    $("mes-sig").addEventListener("click", () => mover(1));
    $("cal-cerrar").addEventListener("click", () => {
      const fecha = estado.dia;
      estado.dia = "";
      pintarMes();
      pintarPanel(false);
      const boton = document.querySelector('.cal-dia[data-fecha="' + fecha + '"]');
      if (boton) boton.focus();
    });
    $("sem-saltar").addEventListener("click", (ev) => {
      irASemana(ev.currentTarget.dataset.semana);
      $("cal-titulo").focus();
    });
    estrecho.addEventListener("change", pintar);

    // Pantalla ancha: filtros siempre abiertos y descargas junto a los botones de vista.
    // Móvil: plegados (salvo en la lista o con algún filtro puesto) y las descargas dentro.
    const colocarFiltros = () => {
      const caja = $("filtros-plegable");
      if (movil.matches) {
        $("descargas-movil").append($("descargas"));
        caja.open = estado.vista === "lista" || Boolean(estado.comunidad || estado.tipo || estado.modalidad);
      } else {
        $("herramientas").append($("descargas"));
        caja.open = true;
      }
    };
    colocarFiltros();
    movil.addEventListener("change", colocarFiltros);

    $("proximas-mas").addEventListener("click", () => { proximasAbiertas = !proximasAbiertas; pintarProximas(); });

    const nombre = () => t("descargas.nombreArchivo") + (enSemana() ? "-semana-" + estado.semana : estado.mes ? "-" + estado.mes : "");
    $("bajar-ics").addEventListener("click", () => A.descargarICS(visibles().elementos.map((e) => e.c), nombre()));
    $("bajar-csv").addEventListener("click", () =>
      A.descargarCSV(visibles().elementos.map((e) => e.c).concat(porConfirmar.filter(pasa)), nombre()));
  }

  function prepararProponer() {
    const enlace = String(A.CONFIG.formularioProponerActo || "").trim();
    if (!/^https:\/\//i.test(enlace)) return;
    const boton = $("proponer");
    boton.href = enlace;
    boton.rel = "noopener noreferrer";
    $("proponer-caja").hidden = false;
    $("proponer-nota").hidden = false;
  }

  async function iniciar() {
    A.traducirPagina();
    prepararProponer();
    leerDireccion();
    let datos;
    try {
      datos = await A.cargar("agenda");
    } catch (error) {
      $("cargando").textContent = t("comun.errorDatos");
      return;
    }
    citas = datos.citas;
    porConfirmar = datos.porConfirmar;
    citas.concat(porConfirmar).forEach((c) => {
      c.texto = A.plano([c.titulo, c.organiza, c.lugar, c.comunidad, c.fuente, c.notas].join(" "));
    });

    // Años de la agenda: los de la fecha en que termina cada cita.
    const anios = new Set(citas.map((c) => c.hasta.slice(0, 4)));
    if (!anios.size) anios.add(hoy.slice(0, 4));
    // Fecha principal: el inicio, salvo que la cita empezara antes del primer año de la agenda.
    citas.forEach((c) => { c.clave = c.ini && anios.has(c.ini.slice(0, 4)) ? c.ini : c.hasta; });
    meses = [...anios].sort().flatMap((a) => Array.from({ length: 12 }, (_, i) => a + "-" + String(i + 1).padStart(2, "0")));
    mesesConCitas = new Set();
    citas.forEach((c) => A.hitos(c).forEach((h) => mesesConCitas.add(h.fecha.slice(0, 7))));
    if (!meses.includes(estado.mes)) estado.mes = "";

    prepararControles();
    if (datos.actualizado) $("actualizado").textContent = t("comun.actualizado", { fecha: A.fechaLarga(datos.actualizado) });
    $("cargando").hidden = true;
    $("contenido").hidden = false;
    pintarProximas();
    pintar();
  }

  iniciar();
})();
