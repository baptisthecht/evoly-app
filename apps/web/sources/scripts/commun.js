      (() => {
        "use strict";
        const d = document;
        const root = d.documentElement;
        try {
          const $ = (s, c = d) => c.querySelector(s);
          const $$ = (s, c = d) => Array.from(c.querySelectorAll(s));
          const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
          const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
          const NB = " ";
          const mq = matchMedia("(prefers-reduced-motion: reduce)");
          let reduce = mq.matches;

          /* --- Codes QR décoratifs (jamais lisibles : données d'exemple) --- */
          function drawQR(svg, seed) {
            let s = seed * 9973 + 17;
            const rnd = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
            const inFinder = (x, y) => (x < 8 && y < 8) || (x > 12 && y < 8) || (x < 8 && y > 12);
            let p = "";
            for (const [x, y] of [
              [0, 0],
              [14, 0],
              [0, 14],
            ]) {
              p += `M${x} ${y}h7v7h-7zM${x + 1} ${y + 1}v5h5v-5zM${x + 2} ${y + 2}h3v3h-3z`;
            }
            for (let y = 0; y < 21; y++)
              for (let x = 0; x < 21; x++) if (!inFinder(x, y) && rnd() > 0.52) p += `M${x} ${y}h1v1h-1z`;
            const path = d.createElementNS("http://www.w3.org/2000/svg", "path");
            path.setAttribute("d", p);
            path.setAttribute("fill-rule", "evenodd");
            svg.setAttribute("shape-rendering", "crispEdges");
            svg.appendChild(path);
          }
          $$("svg[data-qr]").forEach((svg) => drawQR(svg, Number(svg.dataset.qr)));

          /* --- Boucle de défilement (une seule, au rythme de l'écran) --- */
          const onFrame = [];
          let raf = 0;
          const frame = () => {
            raf = 0;
            const vh = innerHeight;
            for (const f of onFrame) f(vh);
          };
          const ask = () => {
            if (!raf) raf = requestAnimationFrame(frame);
          };
          addEventListener("scroll", ask, { passive: true });
          addEventListener("resize", ask);

          /* --- Barre de navigation : un filet quand la page défile --- */
          const navIn = $(".nav-in");
          onFrame.push(() => {
            navIn.classList.toggle("is-scrolled", scrollY > 8);
          });
          const menuBtn = $("[data-menu-btn]");
          const menu = $("#menu");
          const closeMenu = (focusBack) => {
            menu.hidden = true;
            menuBtn.setAttribute("aria-expanded", "false");
            if (focusBack) menuBtn.focus();
          };
          menuBtn.addEventListener("click", () => {
            if (menuBtn.getAttribute("aria-expanded") === "true") closeMenu(false);
            else {
              menu.hidden = false;
              menuBtn.setAttribute("aria-expanded", "true");
              $("a", menu).focus();
            }
          });
          menu.addEventListener("click", (e) => {
            if (e.target.closest("a")) closeMenu(false);
          });
          d.addEventListener("keydown", (e) => {
            if (e.key === "Escape" && menuBtn.getAttribute("aria-expanded") === "true") closeMenu(true);
          });

          const setPaused = () => {};

          /* --- Le lien vers une question l'ouvre --- */
          const openFaq = (id) => {
            const el = id && d.getElementById(id);
            if (el && el.tagName === "DETAILS") el.open = true;
          };
          d.addEventListener("click", (e) => {
            const a = e.target.closest('a[href^="#faq-"]');
            if (a) openFaq(a.getAttribute("href").slice(1));
          });
          openFaq(location.hash.slice(1));

          mq.addEventListener("change", (e) => {
            reduce = e.matches;
            if (reduce) setPaused(true);
          });
          ask();
        } catch (err) {
          root.classList.remove("js");
          console.error(err);
        }
      })();
    
