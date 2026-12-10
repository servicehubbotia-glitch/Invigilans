/* Agenda de Invigilans: página agenda.html.
   Próximas citas, lista, calendario mensual, filtros, descargas y «Fecha por confirmar». */
(() => {
  "use strict";

  const A = window.InvigilansAgenda;
  const { t, tn, el } = A;
  const $ = (id) => document.getElementById(id);

  const PROXIMAS_VISIBLES = 5;
  const estado = { vista: "lista", mes: "", comunidad: "", tipo: "", modalidad: "", pasadas: false, dia: "" };
  const hoy = A.hoy();
  let citas = [];
  let porConfirmar = [];
  let meses = [];
  let proximasAbiertas = false;

  /* ---------- Dirección de la página: guarda los filtros para poder compartirlos ---------- */

  function leerDireccion() {
    const p = A.parametros;
    if (p.get("vista") === "calendario") estado.vista = "calendario";
    ["mes", "comunidad", "tipo", "modalidad"].forEach((k) => { estado[k] = p.get(k) || ""; });
    estado.pasadas = p.get("pasadas") === "1";
  }

  function escribirDireccion() {
    const p = new URLSearchParams();
    if (A.parametros.get("idioma")) p.set("idioma", A.parametros.get("idioma"));
    if (estado.vista === "calendario") p.set("vista", "calendario");
    ["mes", "comunidad", "tipo", "modalidad"].forEach((k) => { if (estado[k]) p.set(k, estado[k]); });
    if (estado.pasadas) p.set("pasadas", "1");
    const consulta = p.toString();
    history.replaceState(null, "", location.pathname + (consulta ? "?" + consulta : ""));
  }

  /* ---------- Qué citas se muestran ---------- */

  const filtradas = () => citas.filter((c) => A.pasaFiltros(c, estado));
  const porTitulo = (a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : a.c.titulo.localeCompare(b.c.titulo, A.idioma));

  /** Citas de un mes (o de un día): las que empiezan, terminan o se celebran en él. */
  function delPeriodo(prefijo) {
    const elementos = [];
    filtradas().forEach((c) => {
      const hito = A.hitos(c).find((h) => h.fecha.startsWith(prefijo));
      if (hito) elementos.push({ c, fecha: hito.fecha, papel: hito.papel });
    });
    return elementos.sort(porTitulo);
  }

  /** Toda la agenda, cada cita una vez, en su fecha principal. */
  function todas() {
    const elementos = [];
    let ocultas = 0;
    filtradas().forEach((c) => {
      if (!estado.pasadas && c.hasta < hoy) { ocultas++; return; }
      elementos.push({ c, fecha: c.clave, papel: c.clave === c.ini ? "" : "fin" });
    });
    return { elementos: elementos.sort(porTitulo), ocultas };
  }

  /** Lo que se ve ahora mismo con los filtros (sin contar el día elegido en el calendario). */
  function visibles() {
    if (estado.vista === "calendario" || estado.mes) return { elementos: delPeriodo(estado.mes), ocultas: 0 };
    return todas();
  }

  function mesPorDefecto() {
    const actual = hoy.slice(0, 7);
    if (meses.includes(actual)) return actual;
    return meses.find((m) => m > actual) || meses[meses.length - 1];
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
    elementos.sort(porTitulo);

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

  /* ---------- Calendario ---------- */

  function pintarCalendario() {
    const mes = estado.mes;
    const [anio, numMes] = mes.split("-").map(Number);
    const diasDelMes = new Date(Date.UTC(anio, numMes, 0, 12)).getUTCDate();
    const hueco = (A.aFecha(mes + "-01").getUTCDay() + 6) % 7; // la semana empieza en lunes

    const porDia = new Map();
    filtradas().forEach((c) => A.hitos(c).forEach((h) => {
      if (!h.fecha.startsWith(mes)) return;
      if (!porDia.has(h.fecha)) porDia.set(h.fecha, []);
      porDia.get(h.fecha).push({ c, papel: h.papel });
    }));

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
        const cuenta = el("span", "cal-cuenta", delDia.length);
        cuenta.setAttribute("aria-hidden", "true");
        boton.append(cuenta);
        const titulos = el("span", "cal-titulos");
        titulos.setAttribute("aria-hidden", "true");
        delDia.slice(0, 2).forEach((e) => {
          const hito = A.textoHito(e.c, e.papel);
          titulos.append(el("span", "cal-t", (hito ? hito + ": " : "") + e.c.titulo));
        });
        if (delDia.length > 2) titulos.append(el("span", "cal-mas", t("calendario.masCitas", { n: delDia.length - 2 })));
        boton.append(titulos);
        boton.addEventListener("click", () => {
          estado.dia = estado.dia === fecha ? "" : fecha;
          pintarCalendario();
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

  function pintarPanel(mueveFoco) {
    const titulo = $("cal-panel-tit");
    const elementos = delPeriodo(estado.dia || estado.mes);
    titulo.textContent = estado.dia
      ? t("calendario.citasDelDia", { fecha: A.fechaLarga(estado.dia) })
      : t("calendario.citasDelMes", { mes: A.nombreMes(estado.mes).toLocaleLowerCase(A.idioma) });
    $("cal-ver-mes").hidden = !estado.dia;
    $("cal-ayuda").hidden = Boolean(estado.dia) || !elementos.length;
    const lista = $("cal-panel-lista");
    lista.replaceChildren(...elementos.map((e) => A.tarjeta(e.c, { nivel: 4, fecha: e.fecha, papel: e.papel })));
    $("cal-panel-vacio").hidden = elementos.length > 0;
    if (mueveFoco) titulo.focus();
  }

  /* ---------- Fecha por confirmar ---------- */

  function pintarPorConfirmar() {
    const seccion = $("por-confirmar");
    seccion.hidden = porConfirmar.length === 0;
    if (!porConfirmar.length) return [];
    const elementos = porConfirmar.filter((c) => A.pasaFiltros(c, estado));
    $("por-confirmar-lista").replaceChildren(...elementos.map((c) => A.tarjeta(c, { nivel: 3, fecha: "", conCalendario: false })));
    $("por-confirmar-vacio").hidden = elementos.length > 0;
    return elementos;
  }

  /* ---------- Pintar todo ---------- */

  function pintar() {
    if (estado.vista === "calendario" && !estado.mes) estado.mes = mesPorDefecto();
    if (estado.dia && !estado.dia.startsWith(estado.mes)) estado.dia = "";
    if (estado.vista !== "calendario") estado.dia = "";

    // Controles
    $("f-mes").value = estado.mes;
    $("f-mes").querySelector('option[value=""]').disabled = estado.vista === "calendario";
    $("f-comunidad").value = estado.comunidad;
    $("f-tipo").value = estado.tipo;
    $("f-modalidad").value = estado.modalidad;
    $("f-pasadas").checked = estado.pasadas;
    $("f-pasadas-caja").hidden = estado.vista === "calendario" || Boolean(estado.mes);
    $("ver-lista").setAttribute("aria-pressed", String(estado.vista === "lista"));
    $("ver-calendario").setAttribute("aria-pressed", String(estado.vista === "calendario"));
    $("vista-lista").hidden = estado.vista !== "lista";
    $("vista-calendario").hidden = estado.vista !== "calendario";

    const { elementos, ocultas } = visibles();
    $("cuenta").textContent = tn("resultados", elementos.length)
      + (ocultas ? " · " + tn("resultados.pasadasOcultas", ocultas) : "");

    if (estado.vista === "calendario") { pintarCalendario(); pintarPanel(false); }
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

    [["f-mes", "mes"], ["f-comunidad", "comunidad"], ["f-tipo", "tipo"], ["f-modalidad", "modalidad"]].forEach(([id, clave]) => {
      $(id).addEventListener("change", (ev) => { estado[clave] = ev.target.value; if (clave === "mes") estado.dia = ""; pintar(); });
    });
    $("f-pasadas").addEventListener("change", (ev) => { estado.pasadas = ev.target.checked; pintar(); });
    $("f-quitar").addEventListener("click", () => {
      Object.assign(estado, { comunidad: "", tipo: "", modalidad: "", pasadas: false, dia: "", mes: estado.vista === "calendario" ? mesPorDefecto() : "" });
      pintar();
    });
    $("filtros").addEventListener("submit", (ev) => ev.preventDefault());

    $("ver-lista").addEventListener("click", () => { estado.vista = "lista"; pintar(); });
    $("ver-calendario").addEventListener("click", () => { estado.vista = "calendario"; pintar(); });
    const moverMes = (paso) => {
      const destino = meses[meses.indexOf(estado.mes) + paso];
      if (destino) { estado.mes = destino; estado.dia = ""; pintar(); }
    };
    $("mes-ant").addEventListener("click", () => moverMes(-1));
    $("mes-sig").addEventListener("click", () => moverMes(1));
    $("cal-ver-mes").addEventListener("click", () => { estado.dia = ""; pintarCalendario(); pintarPanel(true); });

    $("proximas-mas").addEventListener("click", () => { proximasAbiertas = !proximasAbiertas; pintarProximas(); });

    const nombre = () => t("descargas.nombreArchivo") + (estado.mes ? "-" + estado.mes : "");
    $("bajar-ics").addEventListener("click", () => A.descargarICS(visibles().elementos.map((e) => e.c), nombre()));
    $("bajar-csv").addEventListener("click", () =>
      A.descargarCSV(visibles().elementos.map((e) => e.c).concat(porConfirmar.filter((c) => A.pasaFiltros(c, estado))), nombre()));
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

    // Años de la agenda: los de la fecha en que termina cada cita.
    const anios = new Set(citas.map((c) => c.hasta.slice(0, 4)));
    if (!anios.size) anios.add(hoy.slice(0, 4));
    // Fecha principal: el inicio, salvo que la cita empezara antes del primer año de la agenda.
    citas.forEach((c) => { c.clave = c.ini && anios.has(c.ini.slice(0, 4)) ? c.ini : c.hasta; });
    meses = [...anios].sort().flatMap((a) => Array.from({ length: 12 }, (_, i) => a + "-" + String(i + 1).padStart(2, "0")));
    if (!/^\d{4}-\d{2}$/.test(estado.mes)) estado.mes = "";

    prepararControles();
    if (datos.actualizado) $("actualizado").textContent = t("comun.actualizado", { fecha: A.fechaLarga(datos.actualizado) });
    $("cargando").hidden = true;
    $("contenido").hidden = false;
    pintarProximas();
    pintar();
  }

  iniciar();
})();
