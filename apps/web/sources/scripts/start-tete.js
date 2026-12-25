
      /* Venu de la page d'accueil : la page naît dans l'état où l'accueil s'est arrêté, puis la question arrive. Un
         rechargement ou un retour ne rejoue pas l'arrivée. */
      try {
        const nav = (performance.getEntriesByType("navigation")[0] || {}).type || "navigate";
        if (nav === "navigate" && new URLSearchParams(location.search).get("depuis") === "accueil" && !matchMedia("(prefers-reduced-motion: reduce)").matches)
          document.documentElement.classList.add("pf-arrive");
      } catch (e) {}
      /* Sans réponse aux cookies, la question va flotter en bas (tracking.js) : l'aperçu lui rend sa hauteur dès le premier
         affichage */
      try {
        if (!/(?:^|; )evoly_consent=[^;]*%22v%22%3A2\b/.test(document.cookie)) document.documentElement.classList.add("ck-place");
      } catch (e) {}
    