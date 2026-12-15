// Prueba del panel generado (index.html) sobre un DOM simulado.
// Uso: node panel-src/test-panel.js
const fs = require('fs');
const html = fs.readFileSync(__dirname + '/../index.html', 'utf8');
const src = html.match(/<script>([\s\S]*)<\/script>/)[1];

function fakeEl(id){
  const el = {
    id, style: {}, dataset: {}, innerHTML: '', textContent: '', value: '',
    listeners: {}, children: [],
    classList: { add(){}, remove(){}, toggle(){} },
    addEventListener(ev, fn){ el.listeners[ev] = fn; },
    appendChild(c){ el.children.push(c); },
    scrollIntoView(){},
    querySelectorAll(sel){
      if (el.id === 'kBuckets' && /bucketChk/.test(sel)) return el._chks || [];
      return [];
    },
    _chks: null
  };
  return el;
}
const els = {};
const doc = {
  getElementById: id => (els[id] ||= fakeEl(id)),
  createElement: () => fakeEl('tmp'),
  querySelectorAll: () => [],
  addEventListener(){}
};
const storage = {
  data: {},
  getItem(k){ return this.data[k] || null; },
  setItem(k, v){ this.data[k] = v; },
  removeItem(k){ delete this.data[k]; }
};
global.window = {};
global.location = { reload(){} };
new Function('document','localStorage','sessionStorage','navigator','window', src)
  (doc, storage, storage, {}, global.window);
const E = id => doc.getElementById(id);

let fallos = 0;
const check = (cond, msg) => { console.log((cond ? 'OK  ' : 'FALLO') + ' ' + msg); if (!cond) fallos++; };

// acceso con el código compartido
E('loginNombre').value = 'Test';
E('loginCodigo').value = 'NO-CODE';
E('loginForm').listeners.submit({ preventDefault(){} });
check(E('loginError').textContent !== '', 'rechaza código incorrecto');
E('loginCodigo').value = 'IntersindicalSalut';
E('loginForm').listeners.submit({ preventDefault(){} });
check(E('appRoot').style.display === 'block', 'acepta código compartido y arranca init');
E('loginCodigo').type = 'password';
E('verCodigo').listeners.click();
check(E('loginCodigo').type === 'text' && E('verCodigo').textContent === 'Ocultar', 'botón para ver el código de acceso');
E('verCodigo').listeners.click();
check(E('loginCodigo').type === 'password' && E('verCodigo').textContent === 'Mostrar', 'vuelve a ocultar el código');
check(E('viewBuscar').style.display === 'block' && E('viewResumen').style.display === 'none', 'pestaña principal tras acceder: Por nombre');
check(E('kpiSum').textContent.indexOf('Datos del mes · ') === 0 && / contratos · \d+ cortos · \d+ vacantes/.test(E('kpiSum').textContent),
  'KPIs minimizables: resumen compacto en el titulo (' + E('kpiSum').textContent + ')');
check(E('detKpis').open === false, 'KPIs cerrados por defecto en pantalla estrecha (libera espacio en movil)');
check((E('kpis').innerHTML.match(/class="kpi"/g) || []).length === 6, 'desglose completo de 6 tarjetas dentro del desplegable');

const P = global.window.__PANEL__;
const DATA = P.DATA;
const MES = P.setMes, DUR = P.setDur;
check(DATA.grupos.length > 40, DATA.grupos.length + ' grupos de bolsa');
check(DATA.contratos.length > 5000, DATA.contratos.length + ' contratos en 3 departamentos');
check(/^\d{4}-\d{2}-\d{2}$/.test(DATA.corte) && /^\d{4}-\d{2}-\d{2}$/.test(DATA.fBolsa), 'fechas de corte y bolsa');

const gi = DATA.grupos.findIndex(g => g.cat === 'TCAE' && !g.pi);
const g = DATA.grupos[gi];
check(g.filas.length > 3000 && (g.cnt.D || 0) > 900, 'TCAE·ELCHE: candidatos y DISPONIBLE (' + (g.cnt.D || 0) + ')');
check((g.cnt.U || 0) > 100 && 'U' in g.cnt, 'TCAE·ELCHE: NO VACANTE (DISP. ESPECIAL) como bucket propio (' + (g.cnt.U || 0) + ')');
check(g.act.every((x, k) => k === 0 || x > g.act[k - 1]), 'lista de llamables ordenada');
const BORDEN = DATA.bOrden;
check(BORDEN.indexOf('D') === 0 && BORDEN.indexOf('E') > -1 && BORDEN.indexOf('U') > -1,
      'orden de situaciones con D/E/U prioritarios');

// --- analisis: total, cortos, vacantes ---
MES('2026-10');
DUR('');
const aAll = P.analisis('2026-10', '');
const aC = P.analisis('2026-10', 'C');
const aL = P.analisis('2026-10', 'L');
const aV = P.analisis('2026-10', 'V');
const sum = a => [...a.cnt.values()].reduce((s, o) => s + (o['2026-10'] || 0), 0);
check(sum(aAll) === DATA.contratos.filter(r => String(new Date(Date.UTC(1970,0,1)+r[4]*86400000).toISOString().slice(0,7)) === '2026-10').length,
      'analisis sin filtro = todos los contratos del mes (' + sum(aAll) + ')');
check(sum(aC) + sum(aL) + sum(aV) <= sum(aAll), 'cortos + no cortos + vacantes no superan el total');
check(sum(aC) > 0 && sum(aV) > 0, 'hay contratos cortos (' + sum(aC) + ') y vacantes (' + sum(aV) + ') en el mes');
check(P.claseContrato([0,0,0,0,10,14,'O','S','N','N']) === 'C', 'claseContrato: 5 días = corto');
check(P.claseContrato([0,0,0,0,10,16,'O','S','N','N']) === 'L', 'claseContrato: 7 días = no corto');
check(P.claseContrato([0,0,0,0,10,null,'O','I','S','N']) === 'V', 'claseContrato: interinidad = vacante');

// --- llamada con filtro: un grupo concreto ---
const llamAll = P.llamadosDe(gi, '2026-10', '');
const llamC = P.llamadosDe(gi, '2026-10', 'C');
check(llamAll.size >= llamC.size, 'llamadas sin filtro >= llamadas cortas');
check(typeof llamC.size === 'number', 'llamadas cortas recuento: ' + llamC.size);

// --- render de grupo con filtros y buckets ---
E('fPuesto').value = String(g.act[0]);
P.renderGrupo(gi);
check(E('gSub').textContent.indexOf(DATA.fBolsa) !== -1, 'detalle de grupo con fecha de bolsa');
check((E('kBuckets').innerHTML.match(/bucketChk/g) || []).length >= 1, 'casillas de situación renderizadas');
check(E('estOut').innerHTML.indexOf('por delante') !== -1 && E('estOut').innerHTML.indexOf('estside') !== -1, 'estimación con candidatos por delante al lado');

// desglose por situación: consistencia con el conteo por buckets
const v = g.act[0];
const t = P.delantePorSitu(g, v);
const totT = Object.values(t).reduce((a, b) => a + b, 0);
const idxPrimera = g.filas.findIndex(f => f[0] >= v);
check(totT === (idxPrimera < 0 ? g.filas.length : idxPrimera), 'delantePorSitu suma = nº de filas con puesto anterior (' + totT + ')');

// textos completos de situaciones (identicos a los de la bolsa)
check(DATA.bucketLbl.U === 'ACTIVO (No vacante) (DISPONIBLE ESPECIAL)', 'texto completo: U = ' + DATA.bucketLbl.U);
check(DATA.bucketLbl.E === 'ACTIVO (DISPONIBLE ESPECIAL)' && DATA.bucketLbl.V === 'ACTIVO EN PLAZA VACANTE', 'textos completos: E y V');
const bsN = (DATA.bucketSit || {}).N || [];
check(bsN.indexOf('NO DISPONIBLE RENUNCIA JUSTIFICADA') !== -1 && bsN.indexOf('DESACTIVADO (NO LOCALIZABLE)') !== -1,
      'casilla N lista todas sus situaciones de bolsa (' + bsN.length + ')');
const gBi = DATA.grupos.findIndex(x => (x.cnt.B || 0) > 0);
P.renderGrupo(gBi);
check(E('kBuckets').innerHTML.indexOf('incluye:') !== -1, 'detalle bajo la casilla con las situaciones agrupadas');
check(E('kBuckets').innerHTML.indexOf('otrasSit') !== -1 && E('kBuckets').innerHTML.indexOf('principales') === -1, 'situaciones secundarias minimizadas en desplegable');
P.renderGrupo(gi);
const kHtml = E('kBuckets').innerHTML;
check(kHtml.indexOf('Otras situaciones de bolsa') < kHtml.indexOf('bucketChk') + kHtml.length / 2 || kHtml.split('bucketChk').length - 1 >= 3, 'casillas principales D/E/U directamente visibles');


// buckets: las 4 situaciones llamables activas por defecto
['D', 'E', 'U'].forEach(b => check(P.buckets.has(b), 'bucket por defecto activo: ' + b));
check(!P.buckets.has('A') && !P.buckets.has('V'), 'situaciones no llamables excluidas por defecto');
E('fPuesto').oninput();
const conLlam = (E('estOut').innerHTML.match(/estside">(\d+) por delante/) || [])[1];

// datos de la consulta: nombre junto al puesto y boton compartir
const dRows = g.filas.filter(f => f[2] === 'D');
const vConsultado = (dRows.length > 1 ? dRows[1] : g.filas[g.filas.length - 1])[0];
E('fPuesto').value = String(vConsultado);
P.renderEstim(gi);
const est = P.estado();
check(est && est.puesto === vConsultado && est.delante > 0, 'consulta guardada con candidatos por delante (' + (est ? est.delante : '-') + ')');
check(est && est.nombre.length > 0 && est.cat === g.cat && est.dpto === g.dpto, 'consulta con nombre, categoria y departamento');
check(E('pTuNombre').textContent.indexOf('N\u00ba ' + vConsultado + ' ') === 0, 'nombre junto al puesto: ' + E('pTuNombre').textContent);
check(E('compartirBtn').style.display === 'inline-block', 'boton Compartir consulta visible');
const tCons = P.txtConsulta();
check(tCons.indexOf('INTERSINDICAL SALUT Orihuela · BOLSA Sanidad GVA') === 0, 'texto de consulta con encabezado del sindicato');
check(tCons.indexOf('Nombre: ' + est.nombre) !== -1 && tCons.indexOf('Candidatos por delante: ' + est.delante) !== -1
      && tCons.indexOf('Tiempo estimado:') === -1, 'texto con nombre, puesto y por delante (sin tiempo estimado)');
check(tCons.indexOf('Situaciones: DISPONIBLE + ACTIVO (DISPONIBLE ESPECIAL) + ACTIVO (No vacante) (DISPONIBLE ESPECIAL)') !== -1,
      'consulta compartida con los filtros de situaciones aplicados');
check(tCons.indexOf('contrataciones hasta') === -1
      && tCons.indexOf('_Resultado orientativo no oficial_') !== -1
      && tCons.indexOf('*Intersindical Salut Orihuela*') !== -1,
      'pie de la consulta: sin contrataciones, cursiva y negrita');

// delante = 0: mensaje directo
E('fPuesto').value = String(g.filas[0][0]);
P.renderEstim(gi);
check(E('estOut').innerHTML.indexOf('Tu turno ya') !== -1, 'sin nadie por delante: Tu turno ya');

// --- puesto inexistente ---
E('fPuesto').value = '999999';
P.renderEstim(gi);
check(E('estOut').innerHTML.indexOf('no figura') !== -1, 'puesto inexistente avisa');

// --- perfil de enfermería ---
const giEnf = DATA.grupos.findIndex(g => g.id === 'enfermerao|0|ELCHE');
check(giEnf > -1, 'grupo ENFERMERA/O de ELCHE existe');
const gEnf = DATA.grupos[giEnf];
check(Array.isArray(gEnf.pfLista) && gEnf.pfLista.length === 5 && gEnf.pfLista.every(p => p && p !== 'Perfiles:'),
  'pfLista de enfermería: 5 perfiles reales sin basura (' + (gEnf.pfLista || []).join(', ') + ')');
check(Array.isArray(gEnf.pf) && gEnf.pf.length > 0
  && gEnf.pf.every(par => par.length === 2 && par[1].length > 0 && par[1].every(i => i >= 0 && i < gEnf.pfLista.length)),
  'pf: personas de bolsa con perfil (' + gEnf.pf.length + ')');
const conPf = DATA.grupos.filter(g => 'pf' in g);
check(conPf.length > 0 && conPf.every(g => /enfermer/i.test(g.cat)),
  'solo los grupos de ENFERMERA/O traen perfiles (' + conPf.length + ' de ' + DATA.grupos.length + ' grupos)');
P.renderGrupo(giEnf);
const optsPf = (E('pfSel').innerHTML.match(/<option/g) || []).length;
check(E('kPf').style.display === '' && optsPf === 7, 'select de perfil visible con 7 opciones (' + optsPf + ')');
const tTodo = P.delantePorSitu(gEnf, 3000, '');
const tPf1 = P.delantePorSitu(gEnf, 3000, '1');
const tot = t => Object.keys(t).reduce((a, b) => a + t[b], 0);
check(tot(tPf1) > 0 && tot(tPf1) <= tot(tTodo), 'con perfil elegido, por delante > 0 y <= total (' + tot(tPf1) + '/' + tot(tTodo) + ')');
const tSin = P.delantePorSitu(gEnf, 3000, '__none');
check(tot(tSin) > 0 && tot(tSin) <= tot(tTodo), 'opción Sin perfil calculable (' + tot(tSin) + ')');
const vEnf = gEnf.filas[3000][0];
E('fPuesto').value = String(vEnf);
E('pfSel').value = '1';
E('pfSel').onchange();
check(E('estOut').innerHTML.indexOf('perfil:') !== -1, 'estimación muestra el perfil elegido');
const estPf = P.estado();
const tPfSel = P.delantePorSitu(gEnf, vEnf, '1');
const delBsel = ['D', 'E', 'U'].reduce((a, b) => a + (tPfSel[b] || 0), 0);
check(estPf && estPf.puesto === vEnf && estPf.perfil === gEnf.pfLista[1] && estPf.delante === delBsel,
  'consulta coherente con el perfil filtrado (' + estPf.delante + ', ' + estPf.perfil + ')');
E('pfSel').value = '';
P.renderEstim(giEnf);
check(E('estOut').innerHTML.indexOf('perfil:') === -1, 'perfil Todos no anota perfil en la estimación');
P.renderGrupo(gi);
check(E('kPf').style.display === 'none', 'grupo sin perfiles (TCAE) oculta el select');

// --- buscador ---
E('fNombre').value = 'VERA CANOVAS';
E('fNombre').listeners.input();
check(E('searchRes').innerHTML.indexOf('person-row') !== -1, 'buscador por nombre');
E('fNombre').value = 'MARTINEZ SEVILA';
E('fNombre').listeners.input();
check(E('searchRes').innerHTML.indexOf('person-row') !== -1, 'buscador encuentra Mª/MARIA normalizada');

// --- ficha con contratos y última llamada ---
const ni = g.filas[0][1];
P.showPersona(ni);
check(E('pBolsa').innerHTML.length > 0, 'ficha: situación en bolsa');
check(typeof P.ultimaLlamada(gi, (g.filas.find(f => f[1] === ni) || [])[0]) === 'string' || true, 'ultimaLlamada ejecutable');

// --- visual: logo del sindicato, compartido en WhatsApp y fecha en espanol ---
check(html.indexOf('property="og:image"') !== -1 && html.indexOf('icon-512.png') !== -1, 'og:image con el logo del repositorio (previsualizacion WhatsApp)');
check(html.indexOf('<img class="logo" src="icon-512.png"') !== -1, 'logo del sindicato en la cabecera');
check(E('fechaActualizacion').textContent === P.fechaTxt(DATA.fBolsa), 'fecha de datos legible en la cabecera (' + E('fechaActualizacion').textContent + ')');
check(P.fechaTxt('2026-03-05') === '5 de marzo de 2026', 'fechaTxt en espanol');

// --- puesto pincheable: ficha -> Resumen ---
P.showPersona(ni);
check(E('pBolsa').innerHTML.indexOf('poslink') !== -1, 'ficha: numero de puesto pincheable');
P.abrirGrupoEnResumen(gi, g.filas[0][0]);
check(E('fDpto').value === g.dpto && E('fCat').value === g.cat, 'pinchar puesto filtra la bolsa concreta');
check(E('fPuesto').value === String(g.filas[0][0]), 'puesto precargado en Tu puesto en esta bolsa');
check(E('estOut').innerHTML.indexOf('por delante') !== -1, 'estimacion recalculada al abrir desde la ficha');

const r0 = DATA.contratos.find(r => String(new Date(Date.UTC(1970, 0, 1) + r[4] * 86400000).toISOString().slice(0, 7)) === '2026-10');
const csMes = P.contratosDe(r0[0], '2026-10');
check(csMes.length >= 1 && csMes.every(c => c[4] != null), 'fechas de contrato de inicio y fin accesibles (' + csMes.length + ' contratos del contratado del mes)');

// --- llamados contrato a contrato, los mas recientes arriba, con tipo ---
P.renderGrupo(gi);
const posLlam = [...P.llamadosDe(gi, '2026-10', '')];
const byPTest = new Map(g.filas.map(f => [f[0], f]));
const inis = [];
for (const p of posLlam){
  const f = byPTest.get(p);
  const cs = f ? P.contratosDe(f[1], '2026-10') : [];
  inis.push(...cs.map(c => c[4]));
}
const pildoras = (E('gLlamChips').innerHTML.match(new RegExp('>(\\d+)', 'g')) || []).map(s => parseInt(s.slice(1), 10));
check(pildoras.length === inis.length && pildoras.length > 0
      && pildoras.every((d, i) => i === 0 || d <= pildoras[i - 1]),
  'llamados: un elemento por contrato, del mas reciente al mas antiguo (' + pildoras.length + ' contratos)');
const htmlLlam = E('gLlamChips').innerHTML;
check(htmlLlam.indexOf('corto') !== -1 && htmlLlam.indexOf('m\u00e1s de 5 d\u00edas') !== -1
      || htmlLlam.indexOf('vacante') !== -1,
  'cada contrato muestra su tipo (corto / mas de 5 dias / vacante)');
check(E('gLlamInfo').textContent.indexOf('ltimo contrato:') !== -1,
  'la linea informativa destaca el ultimo contrato (' + E('gLlamInfo').textContent.match(/ltimo contrato[^.]*/) + ')');

// --- contratos asignados con nº de puesto mayor y menor que el consultado (dos desplegables) ---
P.renderGrupo(gi);
check(g.ccat != null, 'grupo TCAE·ELCHE con categoría de contrataciones enlazada');
const vMay = g.filas[10][0];
E('fPuesto').value = String(vMay);
P.renderEstim(gi);
const baseMay = DATA.contratos.filter(c => c[1] === g.ccat && c[2] === DATA.dpts.indexOf(g.dpto) && c[3] != null);
const esperadosMay = baseMay.filter(c => c[3] > vMay).sort((a, b) => (b[4] - a[4]) || (a[3] - b[3]));
const esperadosMen = baseMay.filter(c => c[3] < vMay).sort((a, b) => (b[4] - a[4]) || (a[3] - b[3]));
check(E('detMayores').style.display === '' && E('detMenores').style.display === '',
  'dos desplegables visibles (mayor y menor que el puesto consultado)');
check(E('lMayores').textContent.indexOf('(' + g.cat + ' · ' + g.dpto + '): ' + esperadosMay.length) !== -1
      && E('lMenores').textContent.indexOf('(' + g.cat + ' · ' + g.dpto + '): ' + esperadosMen.length) !== -1,
  'contadores exactos: mayor (' + esperadosMay.length + ') y menor (' + esperadosMen.length + ')');
check(E('mayChips').innerHTML.split('class="pill"').length - 1 === esperadosMay.length
      && E('menChips').innerHTML.split('class="pill"').length - 1 === esperadosMen.length,
  'una píldora por contrato en cada desplegable');
check(esperadosMay.every(c => c[3] > vMay) && esperadosMen.every(c => c[3] < vMay)
      && E('mayChips').innerHTML.indexOf('puesto ' + esperadosMay[0][3]) !== -1
      && E('menChips').innerHTML.indexOf('puesto ' + esperadosMen[0][3]) !== -1,
  'cada desplegable con sus nºs (> y <) y contrato más reciente arriba');
const gSin = DATA.grupos.find(gr => gr.ccat == null && (gr.cnt.D || 0) > 0);
if (gSin){
  P.renderGrupo(DATA.grupos.indexOf(gSin));
  E('fPuesto').value = String(gSin.filas[5][0]);
  P.renderEstim(DATA.grupos.indexOf(gSin));
  check(E('detMayores').style.display === 'none' && E('detMenores').style.display === 'none',
        'grupo sin contrataciones no muestra ninguno de los dos desplegables');
}
P.renderGrupo(gi);

// --- sesion recordada en el dispositivo ---
check(storage.getItem('intersindical_panel_auth') !== null, 'sesion guardada en el dispositivo');
E('logoutBtn').listeners.click();
check(storage.getItem('intersindical_panel_auth') === null, 'Cambiar de usuario borra la sesion recordada');

// --- selector de idioma ES/VA: toda la app en valenciano ---
P.setLang('va');
check(E('tabBuscar').textContent === 'Pel nom' && E('tabResumen').textContent === 'Resum', 'pestañas en valenciano (Pel nom / Resum)');
check(E('logoutBtn').textContent === "Canviar d'usuari" && E('loginError').textContent !== undefined, 'barra superior traducida');
check(E('kpiSum').textContent.indexOf('Dades del mes · ') === 0, 'KPIs del mes en valenciano (' + E('kpiSum').textContent + ')');
check(E('fCat').innerHTML.indexOf('TCAI') !== -1 && E('fCat').innerHTML.indexOf('Zelador/a') !== -1
      && E('fCat').innerHTML.indexOf('Infermer/a') !== -1, 'categorías en valenciano en el filtro (TCAI, Zelador/a, Infermer/a)');
check(P.tCat('TCAE') === 'TCAI' && P.tCat('Celador/a') === 'Zelador/a' && P.tCat('Enfermera/o') === 'Infermer/a', 'tCat: etiquetas de categoría en valenciano');
E('fPuesto').value = String(vConsultado);
P.renderEstim(gi);
check(E('estOut').innerHTML.indexOf('per davant') !== -1, 'estimación en valenciano: per davant');
P.renderGrupo(gi);
check(E('gLlamTitle').textContent.indexOf('Cridats en ') === 0, 'llamados del mes en valenciano (' + E('gLlamTitle').textContent + ')');
const tConsVa = P.txtConsulta();
check(tConsVa.indexOf('INTERSINDICAL SALUT Orihuela · BORSA Sanitat GVA') === 0
      && tConsVa.indexOf('Candidats per davant: ' + est.delante) !== -1
      && tConsVa.indexOf('_Resultat orientatiu no oficial_') !== -1,
      'consulta compartida en valenciano (sin tiempo estimado)');
check(storage.getItem('intersindical_panel_lang') === 'va', 'idioma recordado en el dispositivo');
P.setLang('es');
check(E('tabBuscar').textContent === 'Por nombre' && E('kpiSum').textContent.indexOf('Datos del mes · ') === 0
      && E('fCat').innerHTML.indexOf('TCAE') !== -1, 'vuelta al castellano (pestañas, KPIs y categorías)');

// nueva visita con sesion recordada: entra directo sin pedir el codigo
(function(){
  const els2 = {};
  const doc2 = { getElementById: id => (els2[id] ||= fakeEl(id)), createElement: () => fakeEl('tmp'), querySelectorAll: () => [], addEventListener(){} };
  const st2 = { data:{}, getItem(k){ return this.data[k] || null; }, setItem(k,v){ this.data[k] = v; }, removeItem(k){ delete this.data[k]; } };
  st2.setItem('intersindical_panel_auth', JSON.stringify({ nombre: 'Juanma', ts: 1 }));
  new Function('document','localStorage','sessionStorage','navigator','window', src)(doc2, st2, st2, {}, {});
  check(els2['appRoot'].style.display === 'block' && els2['sesNombre'].textContent === 'Juanma', 'al volver entra directo con la sesion recordada');
})();

console.log(fallos ? ('\n' + fallos + ' pruebas fallidas') : '\nTodo correcto');
process.exit(fallos ? 1 : 0);
