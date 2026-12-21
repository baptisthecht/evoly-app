(() => {
  const sc = document.querySelector(".pg-scene"), el = sc && sc.querySelector("[data-vers]");
  if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const io = new IntersectionObserver((es) => {
    if (!es.some((e) => e.isIntersecting)) return;
    io.disconnect();
    const avant = el.textContent, apres = el.dataset.vers;
    const maj = (s) => s && s.split(avant).join(apres).split(avant.toLowerCase()).join(apres.toLowerCase());
    setTimeout(() => {
      el.textContent = apres;
      sc.setAttribute("aria-label", maj(sc.getAttribute("aria-label")));
      if (sc.dataset.evAria) sc.dataset.evAria = maj(sc.dataset.evAria);
    }, 1500);
  });
  io.observe(sc);
})();
