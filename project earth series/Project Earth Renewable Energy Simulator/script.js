'use strict';
/* Project Earth: Renewable Energy Simulator
   Plain JavaScript, no libraries. Sections:
   1 Settings   2 Calculations   3 Text helpers   4 Drawing/animation
   5 Explanations   6 Events   7 Experiments   8 Compare bars   9 Quiz   10 Start-up */

// ===== 1. Settings =====
const WATER_DENSITY = 1000;   // kg/m3
const GRAVITY = 9.81;         // m/s2
const BETZ_LIMIT = 0.593;     // theoretical maximum fraction of wind power a turbine can extract

// One entry per user input. min/max/def are the single source of truth for sliders AND number boxes.
const PARAMS = {
  sun:    { src: 'solar', label: 'Sunlight intensity',      unit: 'W/m²',  min: 0,   max: 1000, step: 10,    def: 800 },
  area:   { src: 'solar', label: 'Panel area',              unit: 'm²',    min: 1,   max: 100,  step: 1,     def: 20 },
  seff:   { src: 'solar', label: 'Panel efficiency',        unit: '%',     min: 5,   max: 30,   step: 0.5,   def: 20 },
  wind:   { src: 'wind',  label: 'Wind speed',              unit: 'm/s',   min: 0,   max: 25,   step: 0.5,   def: 8 },
  radius: { src: 'wind',  label: 'Rotor blade radius',      unit: 'm',     min: 1,   max: 60,   step: 1,     def: 20 },
  rho:    { src: 'wind',  label: 'Air density',             unit: 'kg/m³', min: 0.5, max: 1.5,  step: 0.005, def: 1.225 },
  cp:     { src: 'wind',  label: 'Power coefficient',       unit: '',      min: 0,   max: BETZ_LIMIT, step: 0.001, def: 0.4 },
  weff:   { src: 'wind',  label: 'Other-losses efficiency', unit: '%',     min: 50,  max: 100,  step: 1,     def: 90 },
  head:   { src: 'hydro', label: 'Water head',              unit: 'm',     min: 1,   max: 200,  step: 1,     def: 50 },
  flow:   { src: 'hydro', label: 'Water flow rate',         unit: 'm³/s',  min: 0,   max: 100,  step: 1,     def: 20 },
  heff:   { src: 'hydro', label: 'System efficiency',       unit: '%',     min: 10,  max: 95,   step: 1,     def: 85 }
};
const SOURCES = {
  solar: ['sun', 'area', 'seff'],
  wind:  ['wind', 'radius', 'rho', 'cp', 'weff'],
  hydro: ['head', 'flow', 'heff']
};
const EXPERIMENTS = {
  'sun-half':      { src: 'solar', key: 'sun',    title: 'Sunlight intensity halved', change: v => v / 2 },
  'area-double':   { src: 'solar', key: 'area',   title: 'Panel area doubled',        change: v => v * 2 },
  'wind-double':   { src: 'wind',  key: 'wind',   title: 'Wind speed doubled',        change: v => v * 2 },
  'radius-double': { src: 'wind',  key: 'radius', title: 'Blade radius doubled',      change: v => v * 2 },
  'head-double':   { src: 'hydro', key: 'head',   title: 'Water head doubled',        change: v => v * 2 },
  'flow-double':   { src: 'hydro', key: 'flow',   title: 'Water flow doubled',        change: v => v * 2 }
};

const state = {};          // the current, valid value of every input
let undoSnapshots = {};    // values to return to after an experiment, per source
const $ = id => document.getElementById(id);

// ===== 2. Calculations (pure functions, easy to test) =====
// Never let NaN or Infinity reach the screen.
function safe(n) { return Number.isFinite(n) ? n : 0; }
function clamp(n, lo, hi) { return Math.min(hi, Math.max(lo, n)); }

// Solar power (W) = intensity (W/m2) x area (m2) x efficiency (as a decimal)
function solarPower(sun, area, effPercent) { return safe(sun * area * (effPercent / 100)); }
// Rotor swept area (m2) = pi x r^2
function sweptArea(radius) { return safe(Math.PI * radius * radius); }
// Available wind power (W) = 0.5 x air density x swept area x wind speed^3
function windAvailable(rho, radius, speed) { return safe(0.5 * rho * sweptArea(radius) * Math.pow(speed, 3)); }
// Estimated turbine power (W) = available x power coefficient x other efficiency
function windEstimate(available, cp, otherEffPercent) { return safe(available * cp * (otherEffPercent / 100)); }
// Hydro power (W) = water density x g x flow x head x efficiency
function hydroPower(flow, head, effPercent) { return safe(WATER_DENSITY * GRAVITY * flow * head * (effPercent / 100)); }

function compute(st) {
  const windAvail = windAvailable(st.rho, st.radius, st.wind);
  return {
    solar: solarPower(st.sun, st.area, st.seff),
    windAvail: windAvail,
    wind: windEstimate(windAvail, st.cp, st.weff),
    hydro: hydroPower(st.flow, st.head, st.heff)
  };
}
// The one output number we track for each source when explaining changes.
function primaryOutput(src, st) { return compute(st || state)[src]; }

// ===== 3. Text helpers =====
function nice(n) {                       // readable output numbers
  n = safe(n);
  const a = Math.abs(n);
  if (a < 0.00005) return '0';
  return n.toLocaleString('en-US', { maximumFractionDigits: a >= 100 ? 0 : a >= 1 ? 2 : 4 });
}
function fmtIn(n) { return safe(n).toLocaleString('en-US', { maximumFractionDigits: 3 }); }  // input values
function powerAuto(W) {
  if (W >= 1e6) return nice(W / 1e6) + ' MW';
  if (W >= 1e3) return nice(W / 1e3) + ' kW';
  return nice(W) + ' W';
}
function powerAll(W) { return nice(W) + ' W = ' + nice(W / 1e3) + ' kW = ' + nice(W / 1e6) + ' MW'; }
function pctText(oldV, newV) {
  if (oldV === 0) return newV === 0 ? 'no change, 0 to 0' : 'percentage not defined, it started at zero';
  let p = (newV - oldV) / oldV * 100;
  if (Math.abs(p) < 0.00005) p = 0;
  return (p > 0 ? '+' : '') + nice(p) + '%';
}
function withUnit(key, v) { const p = PARAMS[key]; return fmtIn(v) + (p.unit ? ' ' + p.unit : ''); }

// ===== 4. Drawing and animation =====
let panelCells = [];
function buildPanels() {                 // 12 panel "slots" drawn as SVG rectangles
  const g = $('panels');
  for (let i = 0; i < 12; i++) {
    const r = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    r.setAttribute('x', 140 + (i % 6) * 29);
    r.setAttribute('y', 118 + Math.floor(i / 6) * 30);
    r.setAttribute('width', 26); r.setAttribute('height', 26); r.setAttribute('rx', 3);
    r.setAttribute('fill', '#1d4e89'); r.setAttribute('stroke', '#cfe3f5');
    g.appendChild(r); panelCells.push(r);
  }
}
// seconds === null stops the animation, otherwise it runs with that period
function setAnim(el, name, seconds) {
  if (seconds === null) { el.style.animationName = 'none'; return; }
  el.style.animationName = name;
  el.style.animationDuration = seconds + 's';
}

function drawSolar() {
  const k = state.sun / 1000;            // 0 to 1
  $('sun-rays').style.opacity = state.sun === 0 ? 0 : 0.2 + 0.8 * k;
  $('sun-disc').style.opacity = 0.35 + 0.65 * k;
  $('beams').style.opacity = k;
  $('cloud').style.opacity = 1 - k;      // weaker light drawn as thicker cloud
  const on = clamp(Math.round(state.area / 100 * 12), 1, 12);
  panelCells.forEach((c, i) => { c.style.opacity = i < on ? 0.45 + 0.55 * k : 0.12; });
  setAnim($('beams'), 'dash', state.sun === 0 ? null : 2.5 - 1.5 * k);
  $('panel-caption').textContent = 'Illustration only: ' + on + ' of 12 panel slots filled for ' + fmtIn(state.area) + ' m². Light fades and cloud thickens as intensity falls.';
}
function drawWind() {
  const v = state.wind;
  setAnim($('rotor'), 'spin', v === 0 ? null : clamp(12 / v, 0.5, 12));   // faster wind, shorter period
  setAnim($('gusts'), 'dash', v === 0 ? null : clamp(6 / v, 0.3, 6));
  $('gusts').style.opacity = v === 0 ? 0.1 : 0.3 + 0.7 * v / 25;
  $('blades').setAttribute('transform', 'translate(160 75) scale(' + (0.45 + 0.55 * state.radius / 60) + ')');
  $('wind-caption').textContent = v === 0 ? 'No wind: the rotor is stopped.' : 'Rotor spin rate follows wind speed. Blade length follows the radius setting.';
}
function drawHydro() {
  const f = state.flow;
  const surface = 150 - state.head / 200 * 125;       // taller head = higher reservoir surface
  $('res-water').setAttribute('y', surface);
  $('res-water').setAttribute('height', 175 - surface);
  $('head-line').setAttribute('y1', surface);
  $('head-text').setAttribute('y', Math.min(surface + 18, 168));
  $('head-text').textContent = 'head ' + fmtIn(state.head) + ' m';
  const width = 4 + f / 100 * 14;                      // stronger flow = thicker stream
  const period = f === 0 ? null : clamp(12 / f, 0.25, 12);
  ['pipe', 'outflow'].forEach(id => { $(id).setAttribute('stroke-width', width); setAnim($(id), 'dash', period); $(id).style.opacity = f === 0 ? 0 : 1; });
  setAnim($('wheel'), 'spin', f === 0 ? null : clamp(30 / f, 0.4, 12));
  $('hydro-caption').textContent = f === 0 ? 'No flow: the turbine is stopped.' : 'Stronger flow gives a faster stream and a faster turbine.';
}

// ===== 5. Results and explanations =====
function renderResults(r) {
  $('solar-main').textContent = powerAuto(r.solar);
  $('solar-units').textContent = powerAll(r.solar);
  $('solar-formula').innerHTML = 'Solar power = intensity × area × efficiency<br>= ' + fmtIn(state.sun) + ' W/m² × ' + fmtIn(state.area) + ' m² × ' + fmtIn(state.seff / 100) + ' = <b>' + nice(r.solar) + ' W</b>';

  const area = sweptArea(state.radius);
  $('wind-avail').textContent = powerAuto(r.windAvail);
  $('wind-main').textContent = powerAuto(r.wind);
  $('wind-units').textContent = 'Available: ' + powerAll(r.windAvail) + '.  Estimated output: ' + powerAll(r.wind) + '.  Betz ceiling for this wind: ' + powerAuto(r.windAvail * BETZ_LIMIT) + '.';
  $('wind-formula').innerHTML = 'Swept area = π × r² = π × ' + fmtIn(state.radius) + '² = ' + nice(area) + ' m²<br>' +
    'Available power = ½ × ρ × area × v³ = 0.5 × ' + fmtIn(state.rho) + ' × ' + nice(area) + ' × ' + fmtIn(state.wind) + '³ = <b>' + nice(r.windAvail) + ' W</b><br>' +
    'Estimated output = available × Cp × other efficiency = ' + nice(r.windAvail) + ' × ' + fmtIn(state.cp) + ' × ' + fmtIn(state.weff / 100) + ' = <b>' + nice(r.wind) + ' W</b>';

  $('hydro-main').textContent = powerAuto(r.hydro);
  $('hydro-units').textContent = powerAll(r.hydro);
  $('hydro-formula').innerHTML = 'Hydro power = ρ × g × flow × head × efficiency<br>= ' + WATER_DENSITY + ' × ' + GRAVITY + ' × ' + fmtIn(state.flow) + ' m³/s × ' + fmtIn(state.head) + ' m × ' + fmtIn(state.heff / 100) + ' = <b>' + nice(r.hydro) + ' W</b>';
}

// Why did the output change? Gives the key-specific reason.
function reason(key, oldV, newV) {
  const k = oldV === 0 ? null : newV / oldV;
  const factor = pow => k === null ? 'It started at zero, so it now adds power where there was none. ' :
    (pow === 1 ? 'The inputs are multiplied together, so × ' + nice(k) + ' on this input gives × ' + nice(k) + ' on the output. ' :
     'This input is raised to a power of ' + pow + ', so × ' + nice(k) + ' on it gives × ' + nice(Math.pow(k, pow)) + ' on the result. ');
  switch (key) {
    case 'sun':    return factor(1) + 'Weaker sunlight (clouds, haze, low sun) means fewer photons reach the panel.';
    case 'area':   return factor(1) + 'A bigger panel catches more of the same sunlight.';
    case 'seff':   return factor(1) + 'A more efficient panel turns a larger share of the light into electricity; the rest becomes heat.';
    case 'wind':   return factor(3) + 'Wind speed is cubed: faster air has more energy per kilogram AND more air arrives each second.';
    case 'radius': return factor(2) + 'The swept area is π × r², so the radius is squared.';
    case 'rho':    return factor(1) + 'Denser air has more mass in each cubic metre, so the wind carries more energy.';
    case 'cp':     return factor(1) + 'A larger share of the available wind power is captured. Physics caps this at the Betz limit, about 59.3%.';
    case 'weff':   return factor(1) + 'Less energy is lost in the gearbox, generator and electronics.';
    case 'head':   return factor(1) + 'Water that falls from higher up gives more energy per kilogram.';
    case 'flow':   return factor(1) + 'More water falling each second means more energy each second.';
    default:       return factor(1) + 'Less energy is wasted in the turbine and generator.';
  }
}
function whyText(key, oldV, newV, before, after) {
  const zero = (after === 0 && before > 0) ? ' The output is now zero because the result is a product of the inputs, and one of them is zero.' : '';
  return '<strong>' + PARAMS[key].label + '</strong> changed from ' + withUnit(key, oldV) + ' to ' + withUnit(key, newV) +
    '. Estimated output went from ' + powerAuto(before) + ' to ' + powerAuto(after) + ' (' + pctText(before, after) + '). ' + reason(key, oldV, newV) + zero;
}

function renderAll() {
  const r = compute(state);
  renderResults(r); drawSolar(); drawWind(); drawHydro(); renderBars(r);
}

// ===== 6. Events =====
// Copy state[key] into the slider and number box (skip the box the user is typing in).
function syncInputs(key, skipEl) {
  const r = $(key + '-r'), n = $(key + '-n');
  if (r !== skipEl) r.value = state[key];
  if (n !== skipEl) n.value = state[key];
}
function setError(key, msg) {
  const n = $(key + '-n');
  $(key + '-err').textContent = msg;
  if (msg) n.setAttribute('aria-invalid', 'true'); else n.removeAttribute('aria-invalid');
}
// Called when the user sets a valid new value.
function applyChange(key, newV, skipEl) {
  const src = PARAMS[key].src, oldV = state[key], before = primaryOutput(src);
  state[key] = newV;
  syncInputs(key, skipEl);
  clearExperiment(src);                    // the user is in control again
  renderAll();
  if (oldV !== newV) $(src + '-why').innerHTML = whyText(key, oldV, newV, before, primaryOutput(src));
}
function wireInputs() {
  Object.keys(PARAMS).forEach(key => {
    const p = PARAMS[key], r = $(key + '-r'), n = $(key + '-n');
    r.min = n.min = p.min; r.max = n.max = p.max; r.step = p.step; n.step = 'any';
    n.insertAdjacentHTML('afterend', '<small class="err" id="' + key + '-err" role="alert"></small>');
    n.setAttribute('aria-describedby', key + '-err');
    // Slider: always valid.
    r.addEventListener('input', () => { setError(key, ''); applyChange(key, Number(r.value), r); });
    // Number box while typing: only accept finite numbers inside the allowed range.
    n.addEventListener('input', () => {
      const v = Number(n.value);
      if (n.value.trim() === '' || !Number.isFinite(v)) { setError(key, 'Enter a number from ' + fmtIn(p.min) + ' to ' + fmtIn(p.max) + '.'); return; }
      if (v < p.min || v > p.max) { setError(key, 'Allowed range: ' + fmtIn(p.min) + ' to ' + fmtIn(p.max) + ' ' + p.unit + '.'); return; }
      setError(key, ''); applyChange(key, v, n);
    });
    // When leaving the box: fix anything invalid so the box matches the real value.
    n.addEventListener('change', () => {
      const v = Number(n.value);
      if (n.value.trim() === '' || !Number.isFinite(v)) { setError(key, ''); syncInputs(key); return; }
      const c = clamp(v, p.min, p.max);
      if (c !== v) { setError(key, ''); applyChange(key, c); $(key + '-err').textContent = 'Adjusted to the allowed range.'; }
      else { setError(key, ''); syncInputs(key); }
    });
  });
}
function resetAll() {
  Object.keys(PARAMS).forEach(k => { state[k] = PARAMS[k].def; setError(k, ''); syncInputs(k); });
  undoSnapshots = {};
  Object.keys(SOURCES).forEach(src => { $(src + '-exp').hidden = true; $(src + '-why').textContent = 'Values reset to the defaults. Move a control to see what changes and why.'; });
  renderAll();
}

// ===== 7. Experiments =====
function clearExperiment(src) { delete undoSnapshots[src]; $(src + '-exp').hidden = true; }
function runExperiment(id) {
  const e = EXPERIMENTS[id], p = PARAMS[e.key], src = e.src;
  if (!undoSnapshots[src]) {               // remember the user's own values (first experiment only)
    undoSnapshots[src] = {};
    SOURCES[src].forEach(k => { undoSnapshots[src][k] = state[k]; });
  }
  const oldV = state[e.key], before = primaryOutput(src);
  const wanted = e.change(oldV), used = clamp(wanted, p.min, p.max);
  state[e.key] = used; syncInputs(e.key); setError(e.key, '');
  renderAll();
  const after = primaryOutput(src);
  const note = used !== wanted ? '<p><em>The experiment wanted ' + withUnit(e.key, wanted) + ', which is outside the allowed range, so ' + withUnit(e.key, used) + ' was used instead.</em></p>' : '';
  const box = $(src + '-exp');
  box.innerHTML = '<h4>Experiment: ' + e.title + '</h4>' +
    '<p>This experiment changed your ' + p.label.toLowerCase() + ' from <b>' + withUnit(e.key, oldV) + '</b> to <b>' + withUnit(e.key, used) + '</b>.</p>' + note +
    '<p>Original result: <b>' + powerAuto(before) + '</b>. New result: <b>' + powerAuto(after) + '</b>. Change: <b>' + pctText(before, after) + '</b>.</p>' +
    '<p>' + reason(e.key, oldV, used) + '</p>' +
    '<button type="button" data-undo="' + src + '">Return to the values I chose</button>';
  box.hidden = false;
  $(src + '-why').textContent = 'An experiment is active. Its values are shown in the controls above.';
}
function undoExperiment(src) {
  const snap = undoSnapshots[src];
  if (!snap) return;
  Object.keys(snap).forEach(k => { state[k] = snap[k]; syncInputs(k); setError(k, ''); });
  clearExperiment(src);
  renderAll();
  $(src + '-why').textContent = 'Returned to the values you had chosen before the experiment.';
}

// ===== 8. Compare bars =====
function renderBars(r) {
  const rows = [
    { name: 'Solar panels', w: r.solar, color: '#f0b429' },
    { name: 'Wind turbine', w: r.wind, color: '#2f8f4e' },
    { name: 'Hydroelectric', w: r.hydro, color: '#1f7fb5' }
  ];
  const log = $('scale').value === 'log';
  const scale = w => log ? Math.log10(1 + w) : w;
  const max = Math.max(...rows.map(x => scale(x.w)), 0);
  $('bars').innerHTML = rows.map(x => {
    const pct = max > 0 ? scale(x.w) / max * 100 : 0;
    return '<div class="bar-row"><div>' + x.name + '</div><div class="bar-track"><div class="bar-fill" style="width:' + pct.toFixed(2) + '%;background:' + x.color + '"></div><span class="bar-val">' + powerAuto(x.w) + '</span></div></div>';
  }).join('');
}

// ===== 9. Knowledge check =====
const QUIZ = [
  { q: 'If solar panel area doubles while everything else stays constant, what happens to the estimated output?',
    options: ['It halves', 'It stays the same', 'It doubles', 'It quadruples'], answer: 2,
    why: 'Power = intensity × area × efficiency. Area appears once in the product, so doubling it doubles the output.' },
  { q: 'If wind speed doubles, how does the available wind power change under the simplified formula?',
    options: ['It doubles', 'It becomes 4 times larger', 'It becomes 8 times larger', 'It stays the same'], answer: 2,
    why: 'Available power depends on speed cubed. 2 × 2 × 2 = 8, so a small rise in wind speed makes a big difference.' },
  { q: 'If water flow doubles while head and efficiency stay constant, what happens to hydroelectric output?',
    options: ['It doubles', 'It becomes 4 times larger', 'It halves', 'It stays the same'], answer: 0,
    why: 'Power = ρ × g × flow × head × efficiency. Flow appears once, so twice as much water per second gives twice the power.' },
  { q: 'If the rotor blade radius doubles, what happens to the available wind power?',
    options: ['It doubles', 'It becomes 4 times larger', 'It becomes 8 times larger', 'It stays the same'], answer: 1,
    why: 'Swept area = π × r². Doubling r makes the area 2² = 4 times bigger, and available power is proportional to area.' }
];
function buildQuiz() {
  const box = $('quiz');
  QUIZ.forEach((q, i) => {
    const f = document.createElement('fieldset');
    f.innerHTML = '<legend>Question ' + (i + 1) + '. ' + q.q + '</legend>' +
      q.options.map((o, j) => '<label class="opt"><input type="radio" name="q' + i + '" value="' + j + '"> ' + o + '</label>').join('') +
      '<button type="button" data-check="' + i + '">Check my answer</button><p class="feedback" id="fb' + i + '" aria-live="polite"></p>';
    box.appendChild(f);
  });
  box.addEventListener('click', ev => {
    const i = ev.target.dataset && ev.target.dataset.check;
    if (i === undefined) return;
    const fb = $('fb' + i), chosen = document.querySelector('input[name="q' + i + '"]:checked'), q = QUIZ[i];
    if (!chosen) { fb.className = 'feedback'; fb.textContent = 'Choose an answer first.'; return; }
    const ok = Number(chosen.value) === q.answer;
    fb.className = 'feedback ' + (ok ? 'good' : 'bad');
    fb.textContent = (ok ? 'Correct. ' : 'Not quite. The correct answer is: "' + q.options[q.answer] + '". ') + q.why;
  });
}

// ===== 10. Start-up =====
function init() {
  buildPanels(); buildQuiz(); wireInputs();
  $('reset-all').addEventListener('click', resetAll);
  $('scale').addEventListener('change', () => renderBars(compute(state)));
  document.addEventListener('click', ev => {
    const t = ev.target;
    if (t.dataset && t.dataset.exp) runExperiment(t.dataset.exp);
    if (t.dataset && t.dataset.undo) undoExperiment(t.dataset.undo);
  });
  resetAll();
}
if (typeof document !== 'undefined') init();
