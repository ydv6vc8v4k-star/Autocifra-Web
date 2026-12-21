"use strict";

const tripFields = ["distance", "consumption", "fuelPrice", "journey", "occupants", "tolls", "otherCosts"];
const tripHistoryKey = "ac_trip_history_v1";
const tripForm = document.getElementById("tripForm");
const statusLine = document.getElementById("tripActionStatus");
const historyList = document.getElementById("tripHistory");
const clearHistory = document.getElementById("clearTrips");

function parseTrip(parameters) {
  const values = tripFields.map(name => parameters.get(name));
  if (values.some(value => value === null || !/^\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(value))) return null;
  const [distance, consumption, price, journey, occupants, tolls, extras] = values.map(Number);
  if (!values.map(Number).every(Number.isFinite) || distance <= 0 ||
      ![1, 2].includes(journey) || !Number.isInteger(occupants) ||
      occupants < 1 || occupants > 100 || tolls > 1000000 || extras > 1000000 ||
      !Number.isFinite(distance * journey * consumption * price)) return null;
  return values;
}

function readHistory() {
  try {
    const saved = JSON.parse(localStorage.getItem(tripHistoryKey) || "[]");
    return Array.isArray(saved) ? saved.filter(item => typeof item === "string" &&
      parseTrip(new URLSearchParams(item))).slice(0, 10) : [];
  } catch {
    return [];
  }
}

function renderHistory() {
  const saved = readHistory();
  historyList.replaceChildren(...saved.map(item => {
    const values = new URLSearchParams(item);
    const li = document.createElement("li");
    const link = document.createElement("a");
    link.href = "#viaje:" + item;
    const distance = Number(values.get("distance")) * Number(values.get("journey"));
    link.textContent = distance.toLocaleString("es-ES") + " km · " + values.get("occupants") + " ocupantes";
    li.append(link);
    return li;
  }));
  clearHistory.hidden = !saved.length;
}

function openTrip() {
  if (!location.hash.startsWith("#viaje:")) return;
  const values = parseTrip(new URLSearchParams(location.hash.slice(7)));
  if (!values) {
    statusLine.textContent = "Este enlace de presupuesto está incompleto o contiene valores inválidos.";
    return;
  }
  tripFields.forEach((name, index) => { document.getElementById(name).value = values[index]; });
  tripForm.requestSubmit();
}

let calculated;
tripForm.addEventListener("trip-calculated", () => {
  const params = new URLSearchParams();
  for (const field of tripFields) params.set(field, String(Number(document.getElementById(field).value)));
  calculated = params.toString();
  document.getElementById("tripActions").hidden = false;
  statusLine.textContent = "";
});

document.getElementById("shareTrip").addEventListener("click", async () => {
  const link = document.getElementById("tripLink");
  link.value = location.origin + location.pathname + "#viaje:" + calculated;
  document.getElementById("tripLinkBox").hidden = false;
  try {
    await navigator.clipboard.writeText(link.value);
    statusLine.textContent = "Enlace copiado.";
  } catch {
    link.focus();
    link.select();
    statusLine.textContent = "El enlace está seleccionado para copiarlo.";
  }
});

document.getElementById("saveTrip").addEventListener("click", () => {
  try {
    const saved = readHistory().filter(item => item !== calculated);
    localStorage.setItem(tripHistoryKey, JSON.stringify([calculated, ...saved].slice(0, 10)));
    renderHistory();
    statusLine.textContent = "Presupuesto guardado en este navegador.";
  } catch {
    statusLine.textContent = "El navegador no ha permitido guardar el presupuesto.";
  }
});

clearHistory.addEventListener("click", () => {
  try {
    localStorage.removeItem(tripHistoryKey);
    renderHistory();
    statusLine.textContent = "Historial de presupuestos borrado.";
  } catch {
    statusLine.textContent = "El navegador no ha permitido borrar el historial.";
  }
});

window.addEventListener("hashchange", openTrip);
renderHistory();
openTrip();
