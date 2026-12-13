// El menú de las fichas antiguas está integrado en cada documento.
(() => {
  const menu = document.querySelector("nav.barra .menu");
  if (!menu || menu.querySelector('a[href="/capas/"]')) return;
  const enlace = document.createElement("a");
  enlace.href = "/capas/";
  enlace.textContent = "Las capas";
  menu.insertBefore(enlace, menu.querySelector('a[href="/analisis/"]'));
})();

/* Bibliotecaria de Invigilans.
   Busca en los catálogos de la propia web y presenta las fichas encontradas.
   Si el servidor con IA está configurado, le pide que redacte una respuesta breve
   usando SOLO esas fichas; si no responde, muestra las fichas directamente.
   No guarda ninguna pregunta. */
(() => {
  "use strict";
  const SERVIDOR = "https://invigilans-bibliotecaria-888782651551.europe-west1.run.app"; // URL del servicio Cloud Run, p. ej. "https://invigilans-bibliotecaria-xxxx.europe-west1.run.app"
  const SECCIONES = [["espana", "España"], ["europa", "Europa"], ["internacional", "Internacional"], ["analisis", "Análisis y propuestas"]];
  const MAX = 6;

  const plano = (t) => (t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const VACIAS = new Set(("a al algo algun alguna algunas alguno algunos ante como con contra cual cuales cuando de del desde donde " +
    "dice dicen e el ella ellas en entre era es esa ese eso esta este esto estos estas existe existen hay haya la las le les lo los mas me mi " +
    "muy no nos o para pero por que quien se sea segun ser si sin sobre son su sus tambien te tengo tiene tienen todo todos tu un una unas " +
    "uno unos y ya yo puedo puede consultar consulto encontrar busco buscar quiero saber conocer documento documentos informacion " +
    "legislacion normativa derecho derechos mujer mujeres cosa cosas tema temas caso casos").split(" "));
  /* [patrón en la pregunta, palabras de las que al menos una debe aparecer en la ficha, palabras que suman] */
  const SINONIMOS = [
    [/acoso laboral|acoso en el trabajo|mobbing/, ["acoso"], ["laboral", "trabajo", "empleo", "trabajadora", "despido"]],
    [/acoso sexual/, ["acoso sexual", "acoso"], []],
    [/violencia economica|economic|patrimonial|impago|pension/, ["violencia economica", "economico-patrimonial", "patrimonial", "impago", "pensiones", "alimentos"], []],
    [/estambul/, ["estambul", "convenio del consejo de europa sobre prevencion y lucha contra la violencia contra la mujer"], []],
    [/aborto|interrupcion voluntaria|\bive\b/, ["aborto", "interrupcion voluntaria del embarazo", "salud sexual"], []],
    [/violacion|agresion sexual|consentimiento/, ["violacion", "agresion sexual", "libertad sexual", "consentimiento", "violencia sexual"], []],
    [/maltrato|violencia machista|violencia de genero/, ["violencia de genero", "violencia sobre la mujer", "violencia domestica", "maltrato", "violencia contra la mujer", "violencia contra las mujeres"], []],
    [/custodia|visitas|parentalidad|patria potestad/, ["custodia", "regimen de visitas", "visitas", "parentalidad", "patria potestad"], []],
    [/brecha|salari|retribu|igual valor/, ["brecha", "retribucion", "retributiva", "salarial", "igual valor", "igualdad salarial"], []],
    [/trata|prostitu|explotacion sexual/, ["trata", "explotacion sexual", "prostitucion"], []],
    [/maternidad|embaraz|lactancia|conciliacion/, ["maternidad", "embarazo", "embarazada", "conciliacion", "lactancia"], []],
    [/vicaria/, ["vicaria"], []],
    [/digital|internet|redes sociales|ciber/, ["digital", "ciberacoso", "internet"], []],
    [/orden de proteccion|alejamiento/, ["orden de proteccion", "alejamiento"], []],
    [/cedaw/, ["cedaw", "convencion sobre la eliminacion de todas las formas de discriminacion contra la mujer", "comite para la eliminacion de la discriminacion contra la mujer"], []],
  ];

  const AMBITOS = [
    [/\bespan(a|ol|ola)\b|estatal|autonomic|comunidad autonoma|\bboe\b/, "espana"],
    [/\beuropa\b|europe[oa]|union europea|\bue\b|\btjue\b|\btedh\b|estrasburgo|luxemburgo|consejo de europa|directiva/, "europa"],
    [/\bonu\b|naciones unidas|internacional|\bcedaw\b|\boit\b|unesco|penal internacional/, "internacional"],
    [/jurista|themis|asociacion|analisis|propuesta|alegacion|estudio/, "analisis"],
  ];
  const PAISES = ["alemania", "francia", "italia", "portugal", "polonia", "rumania", "bulgaria", "turquia", "rusia", "ucrania", "grecia",
    "reino unido", "irlanda", "austria", "belgica", "paises bajos", "holanda", "suecia", "dinamarca", "finlandia", "noruega", "suiza",
    "croacia", "eslovenia", "eslovaquia", "hungria", "republica checa", "moldavia", "georgia", "letonia", "lituania", "estonia", "chipre", "malta"];
  const TIPOS = [[/sentencia|jurisprudencia|tribunal|fallo|condena/, "DECISIÓN"], [/\bley\b|leyes|legisla|norma|tratado|convenio|directiva|decreto|obliga/, "NORMA"], [/informe|recomendacion|observacion/, "INFORME"]];

  /* Preguntas sobre quién es quién: se enlaza la página Instituciones */
  const INSTITUCIONES = [
    [/consejo de europa|grevio|tedh|estrasburgo|tribunal europeo de derechos humanos/, "consejo-europa", "Consejo de Europa"],
    [/union europea|\bue\b|tjue|directiva|reglamento europeo|comision europea|parlamento europeo/, "union-europea", "Unión Europea"],
    [/\bonu\b|naciones unidas|cedaw|informe sombra|onu mujeres|relatora/, "onu", "Naciones Unidas"],
  ];
  const PREG_INST = /quien (protege|vigila|supervisa|controla|hace)|instituci|competencia|\bobliga|vinculante|incumpl|sancion|multa|que es (la |el )?(onu|naciones unidas|union europea|consejo de europa|cedaw|grevio|tedh|comite cedaw)|para que sirve|informe sombra|como (puedo|puede una mujer) (acudir|denunciar|reclamar)|rango|jerarquia|que pesa mas/;
  function instituciones(pregunta) {
    const p = plano(pregunta);
    if (!PREG_INST.test(p)) return null;
    const m = INSTITUCIONES.find(([rx]) => rx.test(p));
    return m ? { url: `/instituciones/#${m[1]}`, nombre: m[2] } : { url: "/instituciones/", nombre: null };
  }

  let datos = null, cargando = null;
  function cargar() {
    if (!cargando) cargando = cargarTodo();
    return cargando;
  }
  async function cargarTodo() {
    datos = [];
    await Promise.all(SECCIONES.map(async ([s, nombre]) => {
      try {
        const r = await fetch(`/${s}/catalogo.json`);
        (await r.json()).forEach((d) => {
          d.sec = s; d.secn = nombre;
          d._t = plano(d.t); d._x = plano(d.x); d._o = plano(d.o + " " + d.g); d._m = plano((d.m || []).join(" "));
          datos.push(d);
        });
      } catch (e) { /* una sección que no carga no impide las demás */ }
    }));
    return datos;
  }

  function analizar(pregunta) {
    const p = plano(pregunta);
    const frases = [], terminos = new Set(), requisitos = [];
    SINONIMOS.forEach(([rx, req, extra]) => { if (rx.test(p)) { requisitos.push(req); req.concat(extra).forEach((e) => (e.includes(" ") ? frases.push(e) : terminos.add(e))); } });
    p.replace(/[^a-z0-9ñ\/ ]/g, " ").split(/\s+/).forEach((w) => { if (w.length > 2 && !VACIAS.has(w)) terminos.add(w); });
    const ambito = (AMBITOS.find(([rx]) => rx.test(p)) || [])[1] || null;
    const pais = PAISES.find((x) => p.includes(x)) || null;
    const tipo = (TIPOS.find(([rx]) => rx.test(p)) || [])[1] || null;
    return { frases, terminos: [...terminos], requisitos, ambito, pais, tipo };
  }

  function buscar(pregunta) {
    const q = analizar(pregunta);
    const res = [];
    for (const d of datos) {
      const todo = d._t + " " + d._x + " " + d._m;
      if (q.requisitos.some((req) => !req.some((w) => todo.includes(w)))) continue;
      let s = 0;
      for (const f of q.frases) { if (d._t.includes(f)) s += 6; else if (d._x.includes(f) || d._m.includes(f)) s += 3; }
      for (const w of q.terminos) {
        if (d._t.includes(w)) s += 3; else if (d._x.includes(w)) s += 1.5; else if (d._m.includes(w)) s += 1.5; else if (d._o.includes(w)) s += 1;
      }
      if (s === 0) continue;
      if (q.ambito && d.sec === q.ambito) s += 2.5;
      if (q.tipo && (d.b === q.tipo || (q.tipo === "DECISIÓN" && /sentencia/i.test(d.t)))) s += 2;
      if (q.pais && d._t.includes(q.pais)) s += 6;
      if (q.pais && d.sec === "espana") s -= 3;
      if (d.r) { /* primero la norma que obliga */
        s += Math.max(0, 3.5 - d.r);
        if (q.tipo === "NORMA" && d.b === "NORMA") s += 4;
        if (d.rs < 0 && s >= 6) s += 12;
      }
      if (s >= 3) res.push([s, d]);
    }
    res.sort((a, b) => b[0] - a[0] || (b[1].f || "").localeCompare(a[1].f || ""));
    const top = res.slice(0, MAX).map((x) => x[1]);
    const ORD = { espana: 0, europa: 1, internacional: 2, analisis: 3 };
    const casa = (d) => (q.ambito && d.sec === q.ambito ? 0 : 1);
    top.sort((a, b) => casa(a) - casa(b) || (a.r || 9) - (b.r || 9) || (a.rs || 0) - (b.rs || 0) || ORD[a.sec] - ORD[b.sec]);
    return { q, docs: top, total: res.length };
  }

  /* ---------- interfaz ---------- */
  const CSS = `
.ib-boton{position:fixed;right:18px;bottom:14px;z-index:9999;background:none;border:0;padding:0;cursor:pointer;transition:all .25s ease}
.ib-boton img{display:block;width:170px;height:auto;filter:drop-shadow(0 8px 14px rgba(40,20,60,.28))}
.ib-boton:hover img{transform:translateY(-4px) rotate(-2deg)}
.ib-bocadillo{position:absolute;right:136px;top:8px;white-space:nowrap;background:#fff;color:#4a2770;border:2px solid #4a2770;border-radius:16px 16px 4px 16px;padding:6px 12px;font:700 15px "Atkinson Hyperlegible",system-ui,sans-serif;box-shadow:0 4px 12px rgba(40,20,60,.15)}
.ib-boton.abierto{right:calc(min(440px,100vw - 24px) + 30px);bottom:22px}
.ib-boton.abierto img{width:120px}
.ib-boton.abierto .ib-bocadillo{display:none}
.ib-panel{position:fixed;right:22px;bottom:22px;z-index:10000;width:min(440px,calc(100vw - 24px));height:min(640px,calc(100vh - 44px));display:flex;flex-direction:column;background:#fff;color:#1d1724;border:1px solid #ddd6e4;border-radius:18px;box-shadow:0 12px 40px rgba(40,20,60,.3);font:16px/1.5 "Atkinson Hyperlegible",system-ui,sans-serif;overflow:hidden}
.ib-panel[hidden]{display:none}
.ib-cab{display:flex;align-items:center;gap:12px;padding:14px 16px;border-bottom:3px solid #4a2770}
.ib-cab img,.ib-cab svg{width:58px;height:58px;border-radius:50%;background:#fff;border:1px solid #ddd6e4}
.ib-cab b{display:block;font:700 19px "Source Serif 4",Georgia,serif}
.ib-cab span{color:#5b5166;font-size:14px}
.ib-cerrar{margin-left:auto;background:none;border:0;font-size:26px;line-height:1;color:#5b5166;cursor:pointer;padding:4px 8px}
.ib-msgs{flex:1;overflow:auto;padding:14px 16px;background:#f7f5f1}
.ib-m{margin:0 0 12px;max-width:92%}
.ib-m.yo{margin-left:auto;background:#4a2770;color:#fff;border-radius:14px 14px 4px 14px;padding:9px 13px}
.ib-m.ella{background:#fff;border:1px solid #ddd6e4;border-radius:14px 14px 14px 4px;padding:10px 13px}
.ib-m.ella p{margin:0 0 8px}
.ib-m.ella p:last-child{margin:0}
.ib-ej{display:flex;flex-direction:column;gap:6px;margin-top:8px}
.ib-ej button{text-align:left;font:inherit;font-size:15px;background:#fff;border:1px solid #4a2770;color:#4a2770;border-radius:12px;padding:7px 11px;cursor:pointer}
.ib-fichas{list-style:none;margin:8px 0 0;padding:0}
.ib-fichas li{border-top:1px solid #eee8f2;padding:7px 0}
.ib-fichas a{color:#4a2770;font-weight:700;text-decoration:none}
.ib-fichas a:hover{text-decoration:underline}
.ib-fichas small{display:block;color:#5b5166;font-size:13px}
.ib-num{display:inline-block;min-width:20px;font-size:12px;color:#fff;background:#4a2770;border-radius:6px;text-align:center;margin-right:6px}
.ib-pie{padding:10px 12px;border-top:1px solid #ddd6e4;background:#fff}
.ib-pie form{display:flex;gap:8px}
.ib-pie input{flex:1;font:inherit;padding:10px 12px;border:1px solid #ddd6e4;border-radius:12px}
.ib-pie button{font:inherit;font-weight:700;background:#4a2770;color:#fff;border:0;border-radius:12px;padding:0 16px;cursor:pointer}
.ib-inst{background:#f3edf8;border-radius:10px;padding:8px 10px}.ib-inst a{color:#4a2770;font-weight:700}
.ib-aviso{margin:6px 2px 0;color:#5b5166;font-size:12.5px}
@media(max-width:760px){.ib-boton img{width:96px}.ib-bocadillo{right:78px;font-size:13px}.ib-boton.abierto{display:none}}
`;
  const LIBRO = `<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="24" fill="#f3edf8"/><path d="M12 14h11a4 4 0 0 1 4 4v18a3 3 0 0 0-3-3H12z" fill="#4a2770"/><path d="M36 14H27a4 4 0 0 0-4 4v18a3 3 0 0 1 3-3h10z" fill="#7a4fae"/><circle cx="18" cy="21" r="1.6" fill="#fff"/><circle cx="30" cy="21" r="1.6" fill="#fff"/><path d="M20 26q4 3 8 0" stroke="#fff" stroke-width="1.6" fill="none" stroke-linecap="round"/></svg>`;
  const IMG = "/bibliotecaria/bibliotecaria.png";

  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  let panel, msgs, input;

  function avatar() {
    const s = document.createElement("span");
    s.innerHTML = LIBRO;
    const i = new Image(); i.alt = ""; i.src = IMG;
    i.onload = () => { s.replaceChildren(i); };
    return s;
  }

  function montar() {
    const st = el("style"); st.textContent = CSS; document.head.append(st);
    const boton = el("button", "ib-boton"); boton.type = "button"; boton.setAttribute("aria-label", "Abrir la bibliotecaria de Invigilans");
    const fig = new Image(); fig.src = "/bibliotecaria/bibliotecaria-entera.webp"; fig.alt = "";
    fig.width = 150; fig.height = 148;
    boton.append(el("span", "ib-bocadillo", "¿Te ayudo a buscar?"), fig);
    panel = el("section", "ib-panel"); panel.hidden = true; panel.setAttribute("role", "dialog"); panel.setAttribute("aria-label", "Bibliotecaria de Invigilans");
    const cab = el("div", "ib-cab"); const tt = el("div");
    tt.append(el("b", null, "Bibliotecaria Invigilans"), el("span", null, "¿Qué quieres conocer hoy?"));
    const cerrar = el("button", "ib-cerrar", "×"); cerrar.type = "button"; cerrar.setAttribute("aria-label", "Cerrar");
    cab.append(avatar(), tt, cerrar);
    msgs = el("div", "ib-msgs"); msgs.setAttribute("aria-live", "polite");
    const pie = el("div", "ib-pie"); const f = el("form");
    input = el("input"); input.placeholder = "Escribe tu pregunta…"; input.setAttribute("aria-label", "Tu pregunta"); input.maxLength = 300;
    const env = el("button", null, "Preguntar"); env.type = "submit";
    f.append(input, env);
    pie.append(f, el("p", "ib-aviso", "Te ayudo a encontrar documentos de la biblioteca. No doy asesoramiento jurídico ni guardo tus preguntas."));
    panel.append(cab, msgs, pie);
    document.body.append(boton, panel);

    const saludo = el("div", "ib-m ella");
    saludo.append(el("p", null, "Hola. Puedo ayudarte a encontrar leyes, sentencias, convenios y publicaciones de mujeres juristas."));
    const ej = el("div", "ib-ej");
    ["¿Dónde puedo consultar el Convenio de Estambul?", "¿Qué sentencias existen sobre acoso laboral?", "¿Qué dice la legislación sobre violencia económica?", "¿Quién vigila que España cumpla la CEDAW?"]
      .forEach((t) => { const b = el("button", null, t); b.type = "button"; b.onclick = () => preguntar(t); ej.append(b); });
    saludo.append(ej); msgs.append(saludo);

    boton.onclick = () => { if (!panel.hidden) { close(); return; } panel.hidden = false; boton.classList.add("abierto"); input.focus(); cargar(); };
    const close = () => { panel.hidden = true; boton.classList.remove("abierto"); boton.focus(); };
    cerrar.onclick = close;
    panel.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
    f.onsubmit = (e) => { e.preventDefault(); const t = input.value.trim(); if (t) { input.value = ""; preguntar(t); } };
  }

  function fichas(docs) {
    const ul = el("ul", "ib-fichas");
    docs.forEach((d, i) => {
      const li = el("li"); const a = el("a"); a.href = `/${d.sec}/doc/${d.s}.html`;
      const corto = d.t.length > 170 ? d.t.slice(0, 167).replace(/\s+\S*$/, "") + "…" : d.t;
      a.title = d.t;
      a.append(el("span", "ib-num", String(i + 1)), document.createTextNode(corto));
      li.append(a, el("small", null, [d.secn, d.rl, d.o, d.f].filter(Boolean).join(" · ")));
      ul.append(li);
    });
    return ul;
  }

  function textoConCitas(texto, n) {
    const p = el("p");
    texto.split(/(\[\d+\])/).forEach((trozo) => {
      const m = trozo.match(/^\[(\d+)\]$/);
      if (m) { const k = +m[1]; if (k >= 1 && k <= n) p.append(el("span", "ib-num", String(k))); }
      else if (trozo) p.append(document.createTextNode(trozo));
    });
    return p;
  }

  function respuestaLocal(r) {
    const { q, docs, total } = r;
    const t = [];
    if (!docs.length) {
      t.push("No he encontrado documentos en la biblioteca que encajen con tu pregunta. Prueba con otras palabras, por ejemplo el nombre de una ley, un tribunal o un tema como «violencia sexual» o «igualdad salarial».");
    } else {
      t.push(total > docs.length ? `He encontrado ${total} documentos. Estos son los ${docs.length} que mejor encajan:` : `He encontrado ${docs.length} documento${docs.length > 1 ? "s" : ""} que pueden servirte:`);
    }
    if (q.pais) t.push(`Invigilans todavía no tiene la biblioteca propia de ${q.pais.replace(/^./, (c) => c.toUpperCase())}. Te muestro lo que hay en la biblioteca sobre ese tema, empezando por lo que menciona a ese país, como las sentencias del Tribunal Europeo de Derechos Humanos.`);
    return t;
  }

  async function pedirIA(pregunta, docs) {
    if (!SERVIDOR || !docs.length) return null;
    const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 20000);
    try {
      const r = await fetch(SERVIDOR, {
        method: "POST", headers: { "Content-Type": "application/json" }, signal: ctl.signal,
        body: JSON.stringify({ pregunta, documentos: docs.map((d, i) => ({ n: i + 1, titulo: d.t, organismo: d.o, fecha: d.f, tipo: d.b, seccion: d.secn, temas: d.m, resumen: (d.rl ? `Rango: ${d.rl}. ` : "") + (d.x || "") })) }),
      });
      if (!r.ok) return null;
      const j = await r.json();
      return typeof j.texto === "string" && j.texto.trim() ? j.texto.trim() : null;
    } catch (e) { return null; } finally { clearTimeout(tm); }
  }

  async function preguntar(texto) {
    const yo = el("div", "ib-m yo", texto);
    msgs.append(yo);
    const caja = el("div", "ib-m ella"); caja.append(el("p", null, "Buscando en la biblioteca…")); msgs.append(caja);
    msgs.scrollTop = msgs.scrollHeight;
    await cargar();
    const r = buscar(texto);
    const ia = await pedirIA(texto, r.docs);
    caja.replaceChildren();
    if (ia) ia.split(/\n{2,}/).forEach((par) => caja.append(textoConCitas(par, r.docs.length)));
    else respuestaLocal(r).forEach((par) => caja.append(el("p", null, par)));
    const inst = instituciones(texto);
    if (inst) {
      const pi = el("p", "ib-inst");
      pi.append(document.createTextNode(inst.nombre ? `Para saber qué es ${inst.nombre === "Naciones Unidas" ? "" : "la "}${inst.nombre}, qué competencias tiene y si lo que dice obliga a España, mira su ficha en ` : "Para saber qué hace cada institución, qué competencias tiene y si lo que dice obliga a España, mira "));
      const a = el("a", null, "Instituciones"); a.href = inst.url; pi.append(a, document.createTextNode("."));
      caja.append(pi);
    }
    if (r.docs.length) caja.append(fichas(r.docs));
    msgs.scrollTop = yo.offsetTop - 10;
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", montar); else montar();
})();
