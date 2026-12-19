// Village Weather — Smart Farming Assistant (prototype)
// Data: Open-Meteo (https://open-meteo.com) — forecasts and geocoding.

const GEO_URL = "https://geocoding-api.open-meteo.com/v1/search";
const WX_URL = "https://api.open-meteo.com/v1/forecast";

// Spellings tried (in order) to find the default location through live search.
// Coordinates are never hardcoded: they come from the search result.
const DEFAULT_NAMES = ["Porayar", "Poraiyar", "Tharangambadi"];

// Used only if the live search cannot find Porayar. Position of Porayar post office
// (about 11.02 N, 79.83 E, Mayiladuthurai district). Only the place is saved here;
// all weather values still come live from Open-Meteo.
const PORAYAR_FALLBACK = {
  name: "Porayar", admin2: "Mayiladuthurai", admin1: "Tamil Nadu", country: "India",
  latitude: 11.0197, longitude: 79.8335
};

// Other spellings people use, tried when the first search finds nothing.
const SPELLINGS = { porayar: ["Poraiyar", "Tharangambadi"], poraiyar: ["Porayar", "Tharangambadi"] };

// Text for the interface. Keeping it in one place makes Tamil easy to add later.
const TEXT = {
  noPlace: "We could not find that place. Check the spelling or try a nearby town.",
  noDefault: "Could not find Porayar. Please search for your village or town.",
  fail: "Could not get weather data. Check your internet connection and try again."
};

const WEATHER_CODES = {
  0: ["☀️", "Clear sky"], 1: ["🌤️", "Mostly clear"], 2: ["⛅", "Partly cloudy"], 3: ["☁️", "Cloudy"],
  45: ["🌫️", "Fog"], 48: ["🌫️", "Fog"],
  51: ["🌦️", "Light drizzle"], 53: ["🌦️", "Drizzle"], 55: ["🌧️", "Heavy drizzle"],
  61: ["🌧️", "Light rain"], 63: ["🌧️", "Rain"], 65: ["🌧️", "Heavy rain"],
  66: ["🌧️", "Freezing rain"], 67: ["🌧️", "Freezing rain"],
  71: ["🌨️", "Light snow"], 73: ["🌨️", "Snow"], 75: ["🌨️", "Heavy snow"], 77: ["🌨️", "Snow grains"],
  80: ["🌦️", "Light showers"], 81: ["🌧️", "Showers"], 82: ["⛈️", "Heavy showers"],
  85: ["🌨️", "Snow showers"], 86: ["🌨️", "Snow showers"],
  95: ["⛈️", "Thunderstorm"], 96: ["⛈️", "Thunderstorm with hail"], 99: ["⛈️", "Thunderstorm with hail"]
};

let currentPlace = null;

const $ = (id) => document.getElementById(id);

// ---------- Small helpers ----------
function esc(s) {
  const d = document.createElement("div");
  d.textContent = String(s);
  return d.innerHTML;
}
function has(v) { return v !== null && v !== undefined && !Number.isNaN(v); }
function fmt(v, unit, digits = 0) { return has(v) ? v.toFixed(digits) + " " + unit : "Not available"; }
function weatherInfo(code) { return WEATHER_CODES[code] || ["❓", "Unknown"]; }
function compass(deg) {
  if (!has(deg)) return "";
  return ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][Math.round(deg / 45) % 8];
}
function prettyTime(iso) { // "2026-10-18T14:00" -> "18 Oct, 2:00 pm"
  const d = new Date(iso);
  return d.toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true });
}
function dayName(iso, i) {
  if (i === 0) return "Today";
  if (i === 1) return "Tomorrow";
  return new Date(iso + "T00:00").toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
}
function show(which) { // "loading" | "error" | "content"
  ["loading", "error", "content"].forEach((id) => ($(id).hidden = id !== which));
}

// ---------- Location search ----------
async function searchOnce(name, indiaOnly) {
  const country = indiaOnly ? "&countryCode=IN" : "";
  const url = `${GEO_URL}?name=${encodeURIComponent(name)}&count=8&language=en&format=json${country}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error("Search service returned error " + res.status);
  const data = await res.json();
  return data.results || [];
}

// Tries India first, then the whole world, then other spellings.
async function searchLocation(name) {
  const names = [name, ...(SPELLINGS[name.toLowerCase()] || [])];
  for (const n of names) {
    let list = await searchOnce(n, true);
    if (!list.length) list = await searchOnce(n, false);
    if (list.length) return list;
  }
  return [];
}

function placeLabel(p) {
  return [p.admin3, p.admin2, p.admin1].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i && v !== p.name).join(", ");
}

function showResults(list) {
  const ul = $("results");
  ul.innerHTML = list.map((p, i) =>
    `<li><button data-i="${i}">${esc(p.name)}<small>${esc(placeLabel(p) || p.country)}</small></button></li>`).join("");
  ul.hidden = false;
  ul.onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    ul.hidden = true;
    selectPlace(list[Number(b.dataset.i)]);
  };
}

async function handleSearch() {
  const q = $("q").value.trim();
  if (!q) return;
  show("loading");
  $("content").hidden = !currentPlace;
  try {
    const list = await searchLocation(q);
    if (!list.length) return showError(TEXT.noPlace, false);
    $("loading").hidden = true;
    $("error").hidden = true;
    $("content").hidden = !currentPlace;
    showResults(list);
  } catch (e) {
    showError(TEXT.fail + " (" + e.message + ")", true);
  }
}

async function findDefaultPlace() {
  try {
    for (const name of DEFAULT_NAMES) {
      const list = await searchOnce(name, true);
      const hit = list.find((p) => p.admin1 === "Tamil Nadu");
      if (hit) return hit;
    }
  } catch (e) { /* search service unavailable: use the saved place below */ }
  return PORAYAR_FALLBACK;
}

// ---------- Weather ----------
async function getWeather(lat, lon) {
  const params = new URLSearchParams({
    latitude: lat, longitude: lon, timezone: "auto", forecast_days: 7,
    temperature_unit: "celsius", wind_speed_unit: "kmh", precipitation_unit: "mm",
    current: "temperature_2m,relative_humidity_2m,precipitation,weather_code,wind_speed_10m,wind_direction_10m",
    hourly: "temperature_2m,precipitation_probability,precipitation,weather_code",
    daily: "weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max"
  });
  const res = await fetch(`${WX_URL}?${params}`);
  if (!res.ok) throw new Error("weather failed");
  return res.json();
}

async function selectPlace(place) {
  currentPlace = place;
  await loadWeather();
}

async function loadWeather() {
  if (!currentPlace) return;
  show("loading");
  try {
    const wx = await getWeather(currentPlace.latitude, currentPlace.longitude);
    renderAll(currentPlace, wx);
    $("updated").textContent = "Last successful update: " + new Date().toLocaleString("en-IN");
    show("content");
  } catch (e) {
    showError(TEXT.fail, true);
  }
}

function showError(msg, canRetry) {
  $("errorText").textContent = msg;
  $("retryBtn").hidden = !canRetry;
  show("error");
}

// ---------- Display ----------
function renderAll(place, wx) {
  $("placeName").textContent = place.name;
  $("placeSub").textContent = (placeLabel(place) || place.country) +
    ` · ${place.latitude.toFixed(3)}°N, ${place.longitude.toFixed(3)}°E`;
  renderNow(wx);
  renderHourly(wx);
  renderDaily(wx);
  renderFarmers(wx);
}

function renderNow(wx) {
  const c = wx.current || {};
  const [icon, text] = weatherInfo(c.weather_code);
  $("nowIcon").textContent = icon;
  $("nowTemp").textContent = fmt(c.temperature_2m, "°C", 1);
  $("nowDesc").textContent = text;
  // Rain chance for the current hour comes from the hourly forecast.
  const idx = wx.hourly.time.findIndex((t) => t.slice(0, 13) === (c.time || "").slice(0, 13));
  const chance = idx >= 0 ? wx.hourly.precipitation_probability[idx] : null;
  const wind = has(c.wind_speed_10m) ? `${c.wind_speed_10m.toFixed(0)} km/h ${compass(c.wind_direction_10m)}` : "Not available";
  const stats = [
    ["Humidity", has(c.relative_humidity_2m) ? c.relative_humidity_2m + " %" : "Not available"],
    ["Wind", wind],
    ["Chance of rain this hour", has(chance) ? chance + " %" : "Not available"],
    ["Rain in the last hour (model)", fmt(c.precipitation, "mm", 1)]
  ];
  $("nowStats").innerHTML = stats.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join("");
  $("nowNote").textContent = `Model estimate for ${prettyTime(c.time)} (local time at this place). ` +
    "This is computed by a weather model for the map point, not read from a weather station at this village.";
}

function renderHourly(wx) {
  const h = wx.hourly;
  const today = (wx.current.time || h.time[0]).slice(0, 10);
  const nowHour = (wx.current.time || "").slice(0, 13);
  const rows = [];
  h.time.forEach((t, i) => { if (t.slice(0, 10) === today) rows.push(i); });
  const maxRain = Math.max(2, ...rows.map((i) => h.precipitation[i] || 0));
  $("hourly").innerHTML = rows.map((i) => {
    const [icon, text] = weatherInfo(h.weather_code[i]);
    const rain = h.precipitation[i];
    const p = h.precipitation_probability[i];
    const hh = new Date(h.time[i]).toLocaleTimeString("en-IN", { hour: "numeric", hour12: true });
    return `<div class="hr ${h.time[i].slice(0, 13) === nowHour ? "cur" : ""}" title="${esc(text)}">
      ${hh}<div class="ic">${icon}</div><b>${has(h.temperature_2m[i]) ? Math.round(h.temperature_2m[i]) + "°C" : "–"}</b>
      <div class="bar"><i style="height:${has(rain) ? Math.round((rain / maxRain) * 100) : 0}%"></i></div>
      ${has(rain) ? rain.toFixed(1) + " mm" : "– mm"}<br>${has(p) ? p + " %" : "– %"}</div>`;
  }).join("");
}

function renderDaily(wx) {
  const d = wx.daily;
  const maxRain = Math.max(10, ...d.precipitation_sum.map((v) => v || 0));
  $("daily").innerHTML = d.time.map((t, i) => {
    const [icon, text] = weatherInfo(d.weather_code[i]);
    const rain = d.precipitation_sum[i];
    const p = d.precipitation_probability_max[i];
    return `<div class="day">
      <div><b>${dayName(t, i)}</b></div><div class="ic" title="${esc(text)}">${icon}</div>
      <div><div>${esc(text)}</div><div class="meta">
        <span>🌡️ ${fmt(d.temperature_2m_min[i], "°C")} to ${fmt(d.temperature_2m_max[i], "°C")}</span>
        <span>🌧️ ${fmt(rain, "mm", 1)} forecast</span>
        <span>Rain chance: ${has(p) ? p + " %" : "Not available"}</span>
        <span>💨 up to ${fmt(d.wind_speed_10m_max[i], "km/h")}</span></div></div>
      <div class="rainbar"><i style="width:${has(rain) ? Math.min(100, (rain / maxRain) * 100) : 0}%"></i></div></div>`;
  }).join("");
}

function renderFarmers(wx) {
  const d = wx.daily;
  const items = [];
  const rainDays = [];
  d.time.forEach((t, i) => {
    const mm = d.precipitation_sum[i], p = d.precipitation_probability_max[i];
    if ((has(mm) && mm >= 1) || (has(p) && p >= 40)) rainDays.push({ i, t, mm, p });
  });

  if (!rainDays.length) {
    items.push("No significant rain is forecast in the next 7 days. Forecasts can change, so check again later.");
  } else {
    items.push("Rain may fall in the coming days. Forecasts can change and rain is never certain:");
    rainDays.forEach((r) => items.push(
      `${dayName(r.t, r.i)}: about ${has(r.mm) ? r.mm.toFixed(1) : "?"} mm forecast, rain chance ${has(r.p) ? r.p + " %" : "not available"}.`));
    items.push("You may want to review your planned field activities and check your local soil conditions.");
  }

  const heavy = d.time.map((t, i) => ({ t, i, mm: d.precipitation_sum[i] })).filter((r) => has(r.mm) && r.mm >= 30);
  heavy.forEach((r) => items.push(`⚠️ ${dayName(r.t, r.i)}: heavy rain is possible (${r.mm.toFixed(0)} mm forecast). Check official advisories.`));

  const hot = d.time.map((t, i) => ({ t, i, v: d.temperature_2m_max[i] })).filter((r) => has(r.v) && r.v >= 38);
  hot.forEach((r) => items.push(`⚠️ ${dayName(r.t, r.i)}: very hot weather, up to ${r.v.toFixed(0)} °C. Take care of yourself, workers and animals.`));

  const windy = d.time.map((t, i) => ({ t, i, v: d.wind_speed_10m_max[i] })).filter((r) => has(r.v) && r.v >= 35);
  windy.forEach((r) => items.push(`⚠️ ${dayName(r.t, r.i)}: strong wind, up to ${r.v.toFixed(0)} km/h. Spraying and tall crops may be affected.`));

  $("farmList").innerHTML = items.map((s) => `<li class="${s.startsWith("⚠️") ? "alert" : ""}">${esc(s)}</li>`).join("");
}

// ---------- Manual latitude / longitude ----------
function handleCoords() {
  const lat = parseFloat($("lat").value), lon = parseFloat($("lon").value);
  if (!(lat >= -90 && lat <= 90) || !(lon >= -180 && lon <= 180)) {
    return showError("Enter a valid latitude (-90 to 90) and longitude (-180 to 180).", false);
  }
  selectPlace({ name: "My location", country: "", latitude: lat, longitude: lon });
}

// ---------- Start ----------
async function init() {
  $("searchBtn").onclick = handleSearch;
  $("q").addEventListener("keydown", (e) => { if (e.key === "Enter") handleSearch(); });
  $("refreshBtn").onclick = loadWeather;
  $("coordsBtn").onclick = handleCoords;
  $("porayarBtn").onclick = () => { $("results").hidden = true; init(); };
  $("retryBtn").onclick = () => (currentPlace ? loadWeather() : init());
  show("loading");
  await selectPlace(await findDefaultPlace());
}
init();
