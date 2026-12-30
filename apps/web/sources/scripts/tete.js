/* L'entrée du haut de page ne se joue que si l'onglet est affiché au chargement : sinon tout est déjà là. */
      ((r) => {
        r.classList.add("js");
        if (document.visibilityState === "visible" && !matchMedia("(prefers-reduced-motion: reduce)").matches)
          r.classList.add("intro");
        /* Les sections sous l'écran attendent que le haut de page soit affiché (sections.css, apres.js). Pas quand la page doit
           s'ouvrir plus bas : lien vers une section, retour, rechargement */
        const n = performance.getEntriesByType("navigation")[0];
        if (n?.type === "navigate" && !location.hash && !n.name.includes("#")) r.classList.add("cv");
        /* Sans réponse aux cookies, la question va flotter en bas (tracking.js) : l'accueil lui rend sa hauteur dès le
           premier affichage */
        try {
          if (!/(?:^|; )evoly_consent=[^;]*%22v%22%3A2\b/.test(document.cookie)) r.classList.add("ck-place");
        } catch (e) {}
      })(document.documentElement);
