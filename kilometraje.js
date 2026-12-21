"use strict";

const format = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 3 });
const euros = new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR", maximumFractionDigits: 3 });
const energy = (distance, consumption, price) => distance * consumption * price / 100;

const calculate = {
  kilometraje(n) {
    if (n.to < n.from) throw Error("La lectura final debe ser igual o superior a la inicial.");
    const perYear = (n.to - n.from) / n.days * 365;
    return [`${format.format(perYear / 12)} km/mes · ${format.format(perYear)} km/año`];
  },
  consumo(n) {
    return [`${format.format(n.litres / n.km * 100)} L/100 km`];
  },
  gastos(n) {
    const variable = energy(n.km, n.consumption, n.price);
    const fixed = n.fixed0 + n.fixed1 + n.fixed2 + n.fixed3 + n.fixed4 + n.fixed5;
    const total = variable + fixed;
    return [
      `Energía anual: ${euros.format(variable)}`,
      `Otros costes anuales: ${euros.format(fixed)}`,
      `Total anual: ${euros.format(total)}`,
      `Media mensual: ${euros.format(total / 12)}`,
      n.km ? `Por km: ${euros.format(total / n.km)}` : "Coste por km no aplicable con 0 km"
    ];
  },
  energia(n) {
    return ["Gasolina", "Diésel", "Híbrido no enchufable", "Eléctrico"].map((label, index) => {
      const rate = n["rate" + index];
      const price = n["price" + index];
      return `${label}: ${euros.format(rate * price)}/100 km · ${euros.format(energy(n.km, rate, price))}/año`;
    });
  },
  mantenimiento(n, values) {
    if (n.current < n.odometer) throw Error("La lectura actual debe ser igual o superior a la de la última intervención.");
    const date = new Date(values.get("date") + "T00:00:00Z");
    const today = new Date();
    const localToday = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
    if (date.getTime() > localToday) throw Error("La última intervención no puede tener fecha futura.");
    date.setUTCDate(date.getUTCDate() + n.days);
    const threshold = n.odometer + n.km;
    const remaining = threshold - n.current;
    const rendered = new Intl.DateTimeFormat("es-ES", { dateStyle: "long", timeZone: "UTC" }).format(date);
    return [
      `Fecha prevista: ${rendered}.`,
      `Umbral: ${format.format(threshold)} km.`,
      remaining > 0 ? `Quedan ${format.format(remaining)} km hasta el umbral.` : "Has alcanzado el umbral de kilometraje.",
      date.getTime() <= localToday ? "Ha llegado la fecha prevista." : "Aplica el criterio que se alcance primero."
    ];
  }
};

document.querySelectorAll("form[data-calculator]").forEach(form => {
  const output = form.querySelector("output");
  const download = form.querySelector("[data-export]");
  let rows = [];
  form.addEventListener("input", () => {
    output.replaceChildren();
    rows = [];
    if (download) download.hidden = true;
  });
  form.addEventListener("submit", event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const values = new FormData(form);
    const numbers = Object.fromEntries([...values].map(([key, value]) => [key, Number(value)]));
    try {
      rows = calculate[form.dataset.calculator](numbers, values);
      output.replaceChildren(...rows.map(text => {
        const line = document.createElement("div");
        line.textContent = text;
        return line;
      }));
      if (download) download.hidden = false;
      window.autocifraEvent?.("calculate_vehicle_cost");
    } catch (error) {
      rows = [];
      output.textContent = error.message;
      if (download) download.hidden = true;
    }
  });
  download?.addEventListener("click", () => {
    if (!rows.length) return;
    const csv = ["Concepto;Resultado", ...rows.map(row => {
      const separator = row.indexOf(": ");
      return separator < 0 ? `"${row}";""` : `"${row.slice(0, separator)}";"${row.slice(separator + 2)}"`;
    })].join("\r\n");
    const href = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = href;
    link.download = "coste-anual-autocifra.csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
  });
});
