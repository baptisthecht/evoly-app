/* Pages de texte (tx-) : le sommaire suit la lecture (aria-current sur la partie en cours) ; sur téléphone, il se
   replie au-dessus du texte et se referme quand on choisit une partie. Sans JavaScript, il reste ouvert. */
SX.def("pg-texte", (v) => {
  const toc = v.querySelector(".tx-toc");
  if (!toc) return;
  const btn = toc.querySelector(".tx-toc-b");
  const liens = Array.from(toc.querySelectorAll(".tx-toc-l a"));
  const cibles = liens.map((a) => document.getElementById(decodeURIComponent(a.hash.slice(1))));
  const ouvrir = (o) => {
    toc.classList.toggle("is-open", o);
    btn.setAttribute("aria-expanded", String(o));
  };
  btn.addEventListener("click", () => ouvrir(!toc.classList.contains("is-open")));
  liens.forEach((a) => a.addEventListener("click", () => ouvrir(false)));
  let raf = 0;
  let avant = -2;
  const suivre = () => {
    raf = 0;
    const seuil = Math.min(innerHeight * 0.3, 240);
    let k = -1;
    cibles.forEach((c, i) => {
      if (c && c.getBoundingClientRect().top <= seuil) k = i;
    });
    if (k === avant) return;
    avant = k;
    liens.forEach((a, i) => {
      if (i === k) a.setAttribute("aria-current", "location");
      else a.removeAttribute("aria-current");
    });
    /* Un long sommaire (pages légales) défile seul pour garder la partie en cours sous les yeux */
    if (k >= 0 && toc.scrollHeight > toc.clientHeight + 1) {
      const a = liens[k];
      toc.scrollTop = Math.max(0, a.offsetTop - toc.clientHeight / 2);
    }
  };
  const planifier = () => {
    if (!raf) raf = requestAnimationFrame(suivre);
  };
  addEventListener("scroll", planifier, { passive: true });
  addEventListener("resize", planifier);
  suivre();
});
