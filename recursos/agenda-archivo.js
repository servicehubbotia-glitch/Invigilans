/* Agenda de Invigilans: página agenda-archivo.html.
   Archivo histórico con buscador y filtros por año, comunidad y tipo. */
(() => {
  "use strict";

  const A = window.InvigilansAgenda;
  const { t, tn, el } = A;
  const $ = (id) => document.getElementById(id);

  const TANDA = 100;
  const estado = { q: "", anio: "", comunidad: "", tipo: "", modalidad: "" };
  let citas = [];
  let porConfirmar = [];
  let cuantas = TANDA;

  function escribirDireccion() {
    const p = new URLSearchParams();
    if (A.parametros.get("idioma")) p.set("idioma", A.parametros.get("idioma"));
    ["q", "anio", "comunidad", "tipo"].forEach((k) => { if (estado[k]) p.set(k, estado[k]); });
    const consulta = p.toString();
    history.replaceState(null, "", location.pathname + (consulta ? "?" + consulta : ""));
  }

  function coincide(c) {
    if (!A.pasaFiltros(c, estado)) return false;
    if (estado.anio && c.desde && c.desde.slice(0, 4) !== estado.anio) return false;
    const palabras = A.plano(estado.q).split(/\s+/).filter(Boolean);
    return palabras.every((p) => c.texto.includes(p));
  }

  function pintar() {
    const encontradas = citas.filter(coincide);
    const caja = $("resultados");
    caja.replaceChildren();

    let cuenta = tn("archivo.resultados", encontradas.length);
    if (encontradas.length > cuantas) cuenta += ". " + t("archivo.mostrando", { n: cuantas });
    $("cuenta").textContent = cuenta;

    if (!encontradas.length) caja.append(el("p", "vacio", citas.length ? t("archivo.vacia") : t("archivo.sinDatos")));

    let anioActual = "";
    let ul = null;
    encontradas.slice(0, cuantas).forEach((c) => {
      const anio = c.desde.slice(0, 4);
      if (anio !== anioActual) {
        anioActual = anio;
        caja.append(el("h2", "mes-tit", anio));
        ul = el("ul", "citas");
        caja.append(ul);
      }
      ul.append(A.tarjeta(c, { nivel: 3, conCalendario: false }));
    });
    $("mas").hidden = encontradas.length <= cuantas;

    const sinFecha = porConfirmar.filter((c) => !estado.anio && coincide(c));
    $("por-confirmar").hidden = sinFecha.length === 0;
    $("por-confirmar-lista").replaceChildren(...sinFecha.map((c) => A.tarjeta(c, { nivel: 3, fecha: "", conCalendario: false })));
    escribirDireccion();
  }

  async function iniciar() {
    A.traducirPagina();
    ["q", "anio", "comunidad", "tipo"].forEach((k) => { estado[k] = A.parametros.get(k) || ""; });

    let datos;
    try {
      datos = await A.cargar("historico");
    } catch (error) {
      $("cargando").textContent = t("comun.errorDatos");
      return;
    }
    const texto = (c) => A.plano([c.titulo, c.organiza, c.lugar, c.comunidad, c.fuente, c.notas].join(" "));
    citas = datos.citas.sort((a, b) => (a.desde < b.desde ? 1 : a.desde > b.desde ? -1 : a.titulo.localeCompare(b.titulo, A.idioma)));
    porConfirmar = datos.porConfirmar;
    citas.concat(porConfirmar).forEach((c) => { c.texto = texto(c); });

    const anios = [...new Set(citas.map((c) => c.desde.slice(0, 4)))].sort().reverse();
    if (anios.length) {
      $("titulo").textContent = anios.length > 1
        ? t("archivo.tituloRango", { desde: anios[anios.length - 1], hasta: anios[0] })
        : t("archivo.titulo");
    }

    estado.anio = A.rellenarSelect($("f-anio"),
      [{ valor: "", texto: t("filtros.todosAnios") }].concat(anios.map((a) => ({ valor: a, texto: a }))), estado.anio);
    estado.comunidad = A.rellenarSelect($("f-comunidad"), A.opcionesComunidad(citas.concat(porConfirmar)), estado.comunidad);
    estado.tipo = A.rellenarSelect($("f-tipo"), A.opcionesTipo(), estado.tipo);
    $("f-q").value = estado.q;

    const alCambiar = (id, clave, evento) => $(id).addEventListener(evento, (ev) => {
      estado[clave] = ev.target.value;
      cuantas = TANDA;
      pintar();
    });
    alCambiar("f-anio", "anio", "change");
    alCambiar("f-comunidad", "comunidad", "change");
    alCambiar("f-tipo", "tipo", "change");
    let espera = 0;
    $("f-q").addEventListener("input", (ev) => {
      clearTimeout(espera);
      espera = setTimeout(() => { estado.q = ev.target.value.trim(); cuantas = TANDA; pintar(); }, 200);
    });
    $("f-quitar").addEventListener("click", () => {
      Object.assign(estado, { q: "", anio: "", comunidad: "", tipo: "" });
      ["f-q", "f-anio", "f-comunidad", "f-tipo"].forEach((id) => { $(id).value = ""; });
      cuantas = TANDA;
      pintar();
    });
    $("filtros").addEventListener("submit", (ev) => ev.preventDefault());
    $("mas").addEventListener("click", () => {
      const primeraNueva = cuantas;
      cuantas += TANDA;
      pintar();
      // El foco pasa a la primera entrada nueva para seguir leyendo desde ahí.
      const nueva = document.querySelectorAll("#resultados .cita-tit")[primeraNueva];
      if (nueva) { nueva.tabIndex = -1; nueva.focus(); }
    });

    if (datos.actualizado) $("actualizado").textContent = t("comun.actualizado", { fecha: A.fechaLarga(datos.actualizado) });
    $("cargando").hidden = true;
    $("contenido").hidden = false;
    pintar();
  }

  iniciar();
})();
