# Le billet PDF et le pass Apple Wallet de l'atelier, au dessin validé par le porteur dans la maquette des billets
# (session « billets-wallet », 22 décembre 2026) : mêmes blocs, mêmes mesures, mêmes teintes « profondes » que la page
# d'accueil. La personnalisation ne change que ce que ce dessin permet : la teinte, la police du nom de l'événement et,
# quand l'organisateur a choisi une photo, la photo en haut du billet et en fond du pass (l'iPhone floute lui-même
# l'image de fond d'un pass ; un bandeau, lui, retirerait la vignette de la date, donc il n'y en a pas).
import json
import pathlib

QR = json.loads((pathlib.Path(__file__).parent / "qr-billet.json").read_text(encoding="utf-8"))["qr"]

DONNEES = {
    "bal": {
        "ini": "N",
        "jour": "5",
        "mois": "janv.",
        "date": "Mardi 5\u00a0janvier 2027, 20\u00a0h",
        "portes": "Portes à 19\u00a0h\u00a030",
        "lieu": "Salle des fêtes, Wépion",
        "ville": "Wépion",
        "heure": "20\u00a0h",
        "adresse": "Salle des fêtes, Chaussée de Dinant 1150, 5100 Wépion",
        "tarif": "Normal",
        "prix": "18,00\u00a0€",
        "code": "7HMC\u00a0R2XV",
        "commande": "EVO-KQW8-WZ82",
        "contact": "billetterie@exemple.be",
    },
}


def qr(vue):
    return f'<svg viewBox="{vue}" role="img" aria-label="QR code du billet" shape-rendering="crispEdges"><path d="{QR}"/></svg>'


def billet(ev, e, remboursement):
    d = DONNEES[ev]
    return (
        '<div class="tkv">'
        '<div class="pdf-band">'
        f'<div class="pdf-top"><span class="tk-chip" aria-hidden="true">{d["ini"]}</span><span class="pdf-org">{e["orga"]}</span></div>'
        f'<div class="pdf-head"><div class="pdf-t"><p class="pdf-k">Billet 1 sur 2</p><p class="pdf-ev">{e["titre"]}</p></div>'
        f'<p class="pdf-day"><b>{d["jour"]}</b><span>{d["mois"]}</span></p></div>'
        "</div>"
        '<div class="pdf-body">'
        '<div class="pdf-f">'
        f'<p><span>Date</span><b>{d["date"]}</b><i>{d["portes"]}</i></p>'
        f'<p><span>Lieu</span><b>{d["lieu"]}</b></p>'
        f'<p><span>Tarif</span><b>{d["tarif"]} · {d["prix"]}</b></p>'
        "<p><span>Titulaire</span><b>Léa Martin</b></p>"
        "</div>"
        f'<div class="pdf-qr">{qr("-4 -4 37 37")}<b>{d["code"]}</b></div>'
        '<dl class="pdf-info">'
        "<div><dt>À l’entrée</dt><dd>Présentez ce billet, imprimé ou sur votre téléphone. Chaque QR code n’est accepté qu’une fois\u00a0: ne le partagez pas.</dd></div>"
        f'<div><dt>Adresse</dt><dd>{d["adresse"]}</dd></div>'
        f"<div><dt>Remboursement</dt><dd>{remboursement}</dd></div>"
        f'<div><dt>Organisé par</dt><dd>{e["orga"]} · {d["contact"]}</dd></div>'
        "</dl>"
        "</div>"
        f'<footer class="pdf-foot"><span>Commande {d["commande"]}</span>'
        '<span class="pdf-mention"><svg viewBox="0 0 100 100" aria-hidden="true"><use href="#symbole"/></svg>Billetterie propulsée par Evoly</span></footer>'
        "</div>"
    )


def pass_apple(ev, e):
    d = DONNEES[ev]
    return (
        '<div class="apv">'
        f'<div class="ap-head"><span class="ap-logo" aria-hidden="true">{d["ini"]}</span><span class="ap-logotext">{e["orga"]}</span>'
        f'<div class="ap-f ap-hf"><span class="l">Date</span><span class="v">{d["jour"]}\u00a0{d["mois"]}</span></div></div>'
        f'<div class="ap-pri"><div class="ap-f"><span class="v">{e["titre"]}</span></div>'
        f'<div class="ap-thumb" aria-hidden="true"><b>{d["jour"]}</b><span>{d["mois"]}</span></div></div>'
        f'<div class="ap-row"><div class="ap-f is-court"><span class="l">Heure</span><span class="v">{d["heure"]}</span></div>'
        f'<div class="ap-f"><span class="l">Lieu</span><span class="v">{d["ville"]}</span></div></div>'
        f'<div class="ap-row"><div class="ap-f"><span class="l">Tarif</span><span class="v">{d["tarif"]}</span></div>'
        f'<div class="ap-f is-court"><span class="l">Prix</span><span class="v">{d["prix"]}</span></div>'
        '<div class="ap-f"><span class="l">Titulaire</span><span class="v">Léa Martin</span></div></div>'
        f'<div class="ap-code">{qr("-2 -2 33 33")}<span>{d["code"]}</span></div>'
        "</div>"
    )


BILLETS_CSS = """
/* ---------- Billet PDF et pass Apple : le dessin validé de la maquette des billets (22 décembre 2026) ---------- */
/* Les teintes « profondes » de la page d'accueil : bleu (celle d'un événement créé sans choisir), noir, jaune, bordeaux */
.pz { --tg: var(--org); --tf: var(--org-from); --tt: var(--org-to); }
.pz[data-couleurs="cobalt"], .pz[data-couleurs="ciel"] { --tg: #3b6dff; --tf: #1a2a66; --tt: #0b1230; }
.pz[data-couleurs="nuit"] { --tg: #55555f; --tf: #26262c; --tt: #0b0b0e; }
.pz[data-couleurs="jaune"] { --tg: #b29109; --tf: #5a4a12; --tt: #1f1a06; }
.pz[data-couleurs="vin"] { --tg: #c4405f; --tf: #4d1222; --tt: #1d060c; }

.tkv { --ink: #121216; --ink-soft: #55555f; --line: #e4e4e9; --fg: #ffffff; --fg-k: rgb(255 255 255 / 0.7); --lb: rgb(255 255 255 / 0.7);
  --band: radial-gradient(120% 120% at 90% 0%, var(--tg) 0%, transparent 60%), linear-gradient(160deg, var(--tf), var(--tt));
  display: flex; flex-direction: column; box-sizing: border-box; width: 794px; height: 1123px; background: #ffffff; color: var(--ink);
  font-family: var(--font-text); line-height: 1.4; text-align: left; }
.tkv *, .apv * { box-sizing: border-box; }
.tkv :where(p, dl, dd) { margin: 0; }
.tk-chip { display: grid; place-items: center; flex: 0 0 auto; width: 36px; height: 36px; border-radius: 10px; corner-shape: var(--corner);
  background: #ffffff; color: var(--tt); font-family: var(--font-display); font-size: 19px; font-weight: 500; line-height: 1; }
.pdf-band { padding: 44px 56px 40px; background: var(--band); color: var(--fg); }
.pdf-top { display: flex; align-items: center; gap: 12px; min-height: 36px; font-size: 16px; font-weight: 500; }
.pdf-org { min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.pdf-head { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: end; gap: 32px; min-height: 100px; margin-top: 52px; }
.pdf-t { display: grid; gap: 10px; min-width: 0; }
.pdf-k { font-size: 16px; font-weight: 500; line-height: 1.3; color: var(--lb); }
.pdf-ev { display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 2; font-family: var(--p-ft, var(--font-display));
  font-size: 46px; font-weight: var(--p-tw, 400); line-height: 1.04; letter-spacing: var(--p-tls, -0.02em); overflow-wrap: anywhere; text-wrap: balance; }
.pdf-day { display: grid; justify-items: end; gap: 10px; font-size: 16px; color: var(--fg-k); white-space: nowrap; }
.pdf-day b { font-family: var(--font-notch); font-size: 84px; font-weight: 600; line-height: 0.78; letter-spacing: -0.05em; color: #ffffff; }
.pdf-body { padding: 34px 56px 0; }
.pdf-f { display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, 0.85fr); gap: 20px 40px; }
.pdf-f > p { display: grid; align-content: start; gap: 3px; min-width: 0; }
.pdf-f span { font-size: 13px; color: var(--ink-soft); }
.pdf-f b { font-size: 17px; font-weight: 500; line-height: 1.35; overflow-wrap: anywhere; }
.pdf-f i { font-size: 14px; font-style: normal; color: var(--ink-soft); }
.pdf-qr { display: grid; justify-items: center; gap: 2px; margin-top: 30px; }
.pdf-qr svg { display: block; width: 252px; height: 252px; fill: #121216; }
.pdf-qr b { margin-top: 2px; font-size: 18px; font-weight: 500; letter-spacing: 0.08em; font-variant-numeric: tabular-nums; }
.pdf-info { margin-top: 30px; }
.pdf-info > div { display: grid; grid-template-columns: 132px minmax(0, 1fr); gap: 24px; padding: 9px 0; border-top: 1px solid var(--line); }
.pdf-info dt { font-size: 13px; color: var(--ink-soft); }
.pdf-info dd { font-size: 13px; line-height: 1.45; overflow-wrap: anywhere; }
.pdf-foot { margin: auto 56px 0; padding: 24px 0 34px; display: flex; justify-content: space-between; align-items: center; gap: 24px; font-size: 12px; color: var(--ink-soft); }
.pdf-mention { display: inline-flex; align-items: center; gap: 7px; white-space: nowrap; }
.pdf-mention svg { width: 14px; height: 14px; fill: var(--rose); }

.apv { --fg-k: rgb(255 255 255 / 0.7); --lb: rgb(255 255 255 / 0.7); --ios: -apple-system, "SF Pro Text", system-ui, sans-serif;
  --abg: radial-gradient(85% 42% at 100% 100%, var(--tg) 0%, color-mix(in srgb, var(--tg) 38%, transparent) 38%, transparent 78%),
    radial-gradient(90% 40% at 0% 100%, color-mix(in srgb, var(--tg) 35%, transparent) 0%, transparent 70%), linear-gradient(168deg, var(--tf) 0%, var(--tt) 100%);
  position: relative; isolation: isolate; display: flex; flex-direction: column; box-sizing: border-box; width: 21.4375rem; height: 29.375rem;
  padding: 12px 16px 16px; overflow: hidden; border-radius: 12px; background: var(--abg); color: #ffffff; font-family: var(--ios); line-height: normal;
  text-align: left; mask: radial-gradient(22px at 50% 0, transparent 21px, #000000 22px); }
.apv p { margin: 0; }
.ap-head { display: flex; align-items: center; gap: 8px; height: 50px; min-width: 0; }
.ap-logo { display: grid; place-items: center; flex: 0 0 auto; width: 30px; height: 30px; border-radius: 8px; corner-shape: var(--corner);
  background: #ffffff; color: var(--tt); font: 500 16px/1 var(--font-display); }
.ap-logotext { min-width: 0; overflow: hidden; font-size: 16px; font-weight: 600; white-space: nowrap; text-overflow: ellipsis; }
.ap-hf { flex: 0 0 auto; margin-left: auto; padding-left: 8px; text-align: right; }
.ap-f { display: grid; gap: 1px; min-width: 0; }
.ap-f .l { overflow: hidden; font-size: 11px; font-weight: 600; letter-spacing: 0.01em; color: var(--lb); white-space: nowrap; text-overflow: ellipsis; }
.ap-f .v { overflow: hidden; font-size: 15px; white-space: nowrap; text-overflow: ellipsis; }
.ap-hf .v { font-size: 17px; }
.ap-pri { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 10px; margin-top: 14px; min-height: 64px; }
.ap-pri .v { display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 2; font-size: 25px; line-height: 1.15; white-space: normal; }
.ap-thumb { display: grid; justify-items: end; align-content: center; gap: 4px; width: 90px; height: 90px; margin: -10px 0; font-family: var(--font-text); font-size: 13px; color: var(--fg-k); }
.ap-thumb b { font-family: var(--font-notch); font-size: 58px; font-weight: 600; line-height: 0.78; letter-spacing: -0.05em; color: #ffffff; }
.ap-row { display: flex; justify-content: space-between; gap: 14px; margin-top: 14px; }
.ap-row > .ap-f { flex: 0 1 auto; }
.ap-row > .ap-f.is-court { flex: 0 0 auto; }
.ap-row > .ap-f:last-child:not(:first-child) { text-align: right; }
.ap-code { width: 162px; margin: auto auto 0; padding: 10px 10px 6px; border-radius: 10px; background: #ffffff; color: #000000; text-align: center; }
.ap-code svg { display: block; width: 142px; height: 142px; fill: #000000; }
.ap-code span { display: block; font: 500 12px/1.6 var(--ios); letter-spacing: 0.06em; }

/* Une photo choisie : en haut du billet, assombrie pour garder le texte lisible ; en fond du pass, floutée comme le fait l'iPhone */
.pz:is([data-dispo="banniere"], [data-dispo="plein"]) .pdf-band {
  background: linear-gradient(180deg, color-mix(in srgb, var(--tt) 82%, transparent) 0%, color-mix(in srgb, var(--tt) 72%, transparent) 50%,
    color-mix(in srgb, var(--tt) 86%, transparent) 100%), var(--p-img) center / cover; }
.pz:is([data-dispo="banniere"], [data-dispo="plein"]) .apv::before { content: ""; position: absolute; inset: -2rem; z-index: -1;
  background: linear-gradient(color-mix(in srgb, var(--tt) 76%, transparent), color-mix(in srgb, var(--tt) 76%, transparent)), var(--p-img) center / cover;
  filter: blur(14px); }
"""
