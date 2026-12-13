/* Code de campagne (?offre=CODE) : il suit le visiteur vers l'application, sur les liens d'inscription et de connexion.
   Depuis le modèle gratuit du 13 décembre 2026 (docs/FRAIS_DE_SERVICE.md), le site n'annonce plus d'offre commerciale :
   ce script n'appelle plus l'application et n'affiche rien. Aucun cookie, aucune donnée personnelle. */
(function () {
  var cfg = window.EVOLY_TRACKING || {};
  var app = (cfg.app || "https://app.evoly.me").replace(/\/$/, "");
  var code = (
    new URLSearchParams(location.search).get("offre") || ""
  ).toLowerCase();
  if (!/^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/.test(code)) return;
  document.querySelectorAll('a[href^="' + app + '"]').forEach(function (a) {
    if (a.href.indexOf("offre=") < 0)
      a.href +=
        (a.href.indexOf("?") < 0 ? "?" : "&") +
        "offre=" +
        encodeURIComponent(code);
  });
})();
