/* F3 : couper la revente retire les annonces ouvertes (RG-RSL-09) ; le journal le dit */
SX.def("F3", (v) => {
  const sw = v.querySelector("[data-rs3-sw]");
  const log = v.querySelector(".rs3-log");
  const off = v.querySelector("[data-rs3-off]");
  if (!sw || !log || !off) return;
  sw.addEventListener("change", () => {
    log.classList.toggle("is-off", !sw.checked);
    off.hidden = sw.checked;
  });
});
