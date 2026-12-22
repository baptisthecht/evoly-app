
      /* Venu de la page d'accueil : la page naît dans l'état où l'accueil s'est arrêté, puis la question arrive. Un
         rechargement ou un retour ne rejoue pas l'arrivée. */
      try {
        const nav = (performance.getEntriesByType("navigation")[0] || {}).type || "navigate";
        if (nav === "navigate" && new URLSearchParams(location.search).get("depuis") === "accueil" && !matchMedia("(prefers-reduced-motion: reduce)").matches)
          document.documentElement.classList.add("pf-arrive");
      } catch (e) {}
    