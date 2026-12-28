import { useTranslations } from "next-intl";
import type { CSSProperties } from "react";
import { NomSaisi, Ouverture } from "./EventailVivant";

/**
 * Les cinq billets de l'image de partage du site (apps/web/tools/og.mjs), un par sorte d'organisateur : `i` est leur
 * place dans l'éventail, 0 devant.
 */
const BILLETS = [
  { cle: "electro", i: -2, jour: 13, code: "EV-2710-1" },
  { cle: "match", i: 2, jour: 6, code: "EV-0312-1" },
  { cle: "comedy", i: -1, jour: 20, code: "EV-1932-1" },
  { cle: "festival", i: 1, jour: 2, code: "EV-2207-1" },
  { cle: "concert", i: 0, jour: 9, code: "EV-1048-1" },
] as const;

/**
 * L'éventail de billets du panneau de connexion (maquette UIUX/connexion, choisi par le porteur le 23 décembre 2026) :
 * cinq billets sur un ordinateur, trois au téléphone, où ils sont coupés avant leur QR code. Celui de devant porte le
 * nom de la personne qui se connecte, en organisateur. Un décor : les lecteurs d'écran ne le lisent pas.
 */
export function Eventail({ bande }: { bande: boolean }) {
  const t = useTranslations("loginTickets");
  return (
    <Ouverture>
      {BILLETS.filter(({ i }) => !bande || Math.abs(i) < 2).map(
        ({ cle, i, jour, code }) => (
          <div
            key={cle}
            className={`cx-billet is-${cle}`}
            style={{ "--i": i, "--d": Math.abs(i) } as CSSProperties}
          >
            <i className="cx-billet-ombre" />
            <div className="cx-billet-face">
              <div className="cx-billet-haut">
                <span className="cx-billet-org">{t(`${cle}.letter`)}</span>
                <span>{t(`${cle}.org`)}</span>
                <span>{t("ticket")}</span>
              </div>
              <div className="cx-billet-titre">
                <p>{t(`${cle}.event`)}</p>
                <p className="cx-billet-jour">
                  <b>{jour}</b>
                  <span>{t(`${cle}.month`)}</span>
                </p>
              </div>
              <div className="cx-billet-coupe" />
              <div className="cx-billet-champs">
                {(["date", "venue", "price"] as const).map((champ) => (
                  <div key={champ}>
                    <span>{t(champ)}</span>
                    <b>{t(`${cle}.${champ}`)}</b>
                  </div>
                ))}
                <div>
                  <span>{t(i === 0 ? "organizedBy" : "holder")}</span>
                  <b>
                    {i === 0 ? (
                      <NomSaisi exemple={t(`${cle}.holder`)} />
                    ) : (
                      t(`${cle}.holder`)
                    )}
                  </b>
                </div>
              </div>
              {bande ? null : (
                <div className="cx-billet-qr">
                  <i />
                  <span>{code}</span>
                </div>
              )}
            </div>
          </div>
        ),
      )}
    </Ouverture>
  );
}
