/*  
  UI helpers — filter presets, text option reveal, Advanced strip, result info.
  Presenters only: each function reads or writes one surface, wiring stays in index.js.
*/

var ui = {
  "filters": {
    "sepia": "sepia(1)",
    "invert": "invert(1)",
    "grayscale": "grayscale(1)",
    "vivid": "saturate(1.8) contrast(1.1)",
    "warm": "sepia(0.35) saturate(1.3) brightness(1.05)"
  },
  "presetFilter": function (value) {
    const filter = document.getElementById("filter");
    if (!filter) return;
    /*  */
    if (value === "none") filter.value = '';
    if (ui.filters[value]) filter.value = ui.filters[value];
  },
  "markPreset": function (value) {
    const preset = document.getElementById("filterPreset");
    if (!preset) return;
    /*  */
    let match = "custom";
    const keys = Object.keys(ui.filters);
    /*  */
    for (let i = 0; i < keys.length; i++) {
      if (ui.filters[keys[i]] === value) match = keys[i];
    }
    /*  */
    preset.value = value ? match : "none";
  },
  "textReveal": function () {
    const text = document.getElementById("gifText");
    const rows = document.querySelectorAll(".textopts");
    const on = Boolean(text && text.value);
    /*  */
    for (let i = 0; i < rows.length; i++) rows[i].classList.toggle("on", on);
  },
  "advancedToggle": function () {
    const head = document.getElementById("advanced");
    if (!head) return;
    /*  */
    const open = head.getAttribute("data-open") === "1" ? "0" : "1";
    /*  */
    head.setAttribute("data-open", open);
    config.storage.write("advanced", open);
  },
  "advancedRestore": function () {
    const head = document.getElementById("advanced");
    const value = config.storage.read("advanced");
    /*  */
    if (head) head.setAttribute("data-open", value === "1" ? "1" : "0");
  },
  "info": function (message) {
    const info = document.querySelector(".result .info");
    if (info) info.textContent = message || '';
  }
};
