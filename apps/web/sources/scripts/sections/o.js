/* O1 : l'orbite tourne une fois à son arrivée (32°, en 4,6 s), puis s'arrête ; jamais si le mouvement est réduit */
SX.def("O1", (v) => {
  const orb = v.querySelector(".o1-orb");
  if (!orb || SX.reduce()) return;
  const io = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    orb.classList.add("is-on");
    io.disconnect();
  }, { threshold: 0.3 });
  io.observe(orb);
});
