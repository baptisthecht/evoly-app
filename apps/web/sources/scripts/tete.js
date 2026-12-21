/* L'entrée du haut de page ne se joue que si l'onglet est affiché au chargement : sinon tout est déjà là. */
      ((r) => {
        r.classList.add("js");
        if (document.visibilityState === "visible" && !matchMedia("(prefers-reduced-motion: reduce)").matches)
          r.classList.add("intro");
      })(document.documentElement);
