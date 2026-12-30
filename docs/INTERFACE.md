# Consignes d'interface de l'application

Comment écrire un écran de l'application (espace organisateur, compte, back-office) dans la charte validée le
16 décembre 2026. Le pourquoi et l'historique des choix sont dans [DECISIONS.md](DECISIONS.md), les maquettes dans
[`UIUX/`](../UIUX/README.md) (l'application : `UIUX/appli-charte`). La billetterie publique, les e-mails et les billets
suivent la même charte, avec la personnalisation de chaque organisateur : ses couleurs et ses polices restent les
siennes.

Avant de livrer un écran, se poser la question : quelqu'un pourrait-il dire sans hésiter qu'une IA l'a fait ? Si oui,
ce n'est pas fini.

## Structure

- **Des lignes et des sections, pas des cartes.** Listes et tableaux : des lignes séparées par des filets
  (`border-line`), sous un titre de bloc (`SectionTitle` : Stack Sans Headline 18 px, graisse 500) avec un lien discret
  à droite. Un panneau, quand il en faut un : plat, filet de 1 px, coins de la charte (`evoly-corner`,
  `rounded-[var(--r-md)]`), 24 px de marge intérieure.
- **Espacement** : l'échelle de la charte (4, 8, 12, 16, 24, 32, 48, 96, 128 px) ; 8 px entre un libellé et son champ,
  16 px entre deux champs, 24 px sous une rangée d'onglets, 32 et 48 px entre les blocs.
- **Réglages et formulaires de page** : `SettingsRow` : le titre (18 px) et son explication (14 px gris) dans une
  colonne de 15 rem, les champs à droite sur 32 rem au plus (`wide` pour un éditeur avec aperçu). Le bouton d'envoi à
  sa taille, jamais étiré.
- **Navigation** : les onglets soulignés de l'en-tête (parties d'un événement, d'une section), puis les onglets en
  boutons (`ButtonTabs`, la pilule grise de la maquette) pour les pages d'une partie ; le bouton de la page à droite
  de cette rangée, dans `BarActions`, en secondaire quand la page a déjà son bouton principal (« Copier le lien »).
  Une explication de la page en 14 px gris au-dessus de son contenu (720 px au plus).
- **Pas d'ombre**, sauf pour ce qui flotte : fenêtre, menu, feuille du téléphone.
- **Une chose qui ressort par écran** (le grand chiffre rose, l'encart du rythme). Au plissement d'yeux, le reste est
  calme.
- **Indicateurs** : `Stat` et `StatRow` : libellé gris en 14 px, chiffre en Stack Sans Headline 28 px, graisse 500,
  chiffres alignés. Trois ou quatre au plus ; jamais un indicateur qui n'est pas calculé.

## Couleur

- Les rôles passent par les jetons de `packages/ui` : aucune couleur en dur (un test le vérifie). Thème de nuit par le
  système ou forcé, avec les mêmes variables ; `.theme-nuit` pose les rôles de la nuit sur une partie d'une page de
  jour.
- **Encre** (#121216) : le texte, le bouton principal, la barre latérale (le jour comme la nuit). **Blanc** et **gris
  neutres** : les fonds, le bouton secondaire, les pastilles d'état, les filets.
- **Rose vif** (#FF3D8B), rare : le logo, le grand chiffre de l'encart (un seul par écran), le repère du rythme sur les
  jauges, la barre d'aujourd'hui de l'histogramme. Jamais pour un bouton ni pour un texte courant.
- **Vert, orange, rouge** : des états uniquement (payé, en avance, un peu lent, dépassé, échec), en pastille pleine ou
  en texte.

## Typographie

- **Stack Sans Text** pour le texte (15 px dans l'espace organisateur), **Stack Sans Headline** pour les titres (page
  en 28 px, bloc en 18 px, graisse 400 à 500, jamais de gras), **Stack Sans Notch** (`font-figures`) pour le grand
  chiffre de l'encart et nulle part ailleurs.
- Textes secondaires en 14 px gris (`text-ink-soft`) ; chiffres alignés (`tabular-nums`) dans les tableaux et les
  montants.
- **Pas de capitales espacées**, pas d'écriture script, pas de salutation ni de slogan.

## Composants

- **Boutons** (`Button`, `ButtonLink`) : 50, 42 ou 34 px de haut, coins en super-ellipse ; principal à l'encre,
  secondaire gris, discret sans fond. Un bouton qui envoie un formulaire ou ouvre une confirmation reste inactif
  jusqu'au chargement de React (`useHydrated()`) ; ensuite, jamais éteint sans raison : refusé, il dit tout ce qui manque
  d'un coup, chaque détail avec son lien (`PublishRefused`), et le message d'un formulaire revient à l'écran (`showRefused`).
  Au téléphone, « Enregistrer » se colle au-dessus des onglets tant qu'une modification attend.
- **Champs** (`Field`, `Input`, `Select`, `TEXTAREA_CLASS`) : 42 px dans l'espace organisateur, libellé en 15 px,
  graisse 500, 8 px au-dessus, aide en 14 px gris dessous ; dates avec `DateTimeField` (« 21 nov. 2026, 20:00 »), sans
  heure tant qu'elle reste à choisir (`dateOnly`, `formatEventWhen`) ;
  recherche et filtres d'une barre d'outils en 42 px. Choix exclusifs : choix segmenté (`segClass`) ou choix en cartes
  (`choiceCardClass`) ; oui ou non : interrupteur (`SwitchRow`).
- **Tableaux** : le composant unique `DataTable` : en-têtes de 40 px en 14 px gris, graisse 500 ; lignes de 56 px ;
  cellules 8 px 16 px. Au téléphone, des fiches (titre 15 px, graisse 500, pastilles sur leur ligne, détails en deux
  colonnes avec leur intitulé gris) ; `mobileLines` pour les commandes (le nom et son détail à gauche, le montant en
  haut à droite). Un tableau vide montre l'état vide commun.
- **État vide** (`EmptyState`, ou `emptyState` d'un tableau) : le pictogramme de la page dans une tuile grise de 44 px,
  le titre en 18 px et l'explication en 16 px, en gris, l'action 24 px plus bas.
- **Pastilles d'état** (`Badge`) : texte à l'encre sur gris, avec la pastille pleine de l'état (`icon` : `s-ok`,
  `s-warn`, `s-ko`) ou un point ; jamais de point qui pulse en continu.
- **Initiales** (`Avatar`) : en carré très arrondi, jamais en cercle.
- **Fenêtres** : `Dialog` (540 px, 680 pour les grandes ; feuille du bas au téléphone). Ses boutons dans son pied
  (`DialogFooter`, le bouton d'envoi porte `form={id}`), « Annuler » à gauche du bouton principal, qui dit ce qu'il
  fait (« Créer le tarif », pas « Valider »).
- **Jauge de ventes** : toujours `SalesGauge`, qui porte le repère du rythme et le dit en mots (règle dans
  `packages/core/src/pace.ts`).
- **Téléphone** : la barre d'onglets en bas (Accueil, Événements, Commandes, Finances, Plus), la même dans un
  événement ; un libellé long (l'allemand) élargit sa colonne au lieu de chevaucher son voisin, et sous 16 rem (texte
  très agrandi) la barre n'a plus que ses icônes ; « Plus » ouvre une feuille en lignes par groupe ; le titre de page
  en 28 px. Un brouillon garde « Aperçu » et « Publier » dans une rangée collée au-dessus d'elle (`TabBarRow`, RG-EVT-13), à
  12 px des onglets, qui s'efface quand la page a sa propre barre d'action (`data-page-bar`).
- **Liste à cocher** (`CheckList`) : ce qu'il reste à faire, une ligne par étape, son lien à droite ; « Avant de publier » et
  « Prochaines étapes ».

## Icônes et mouvement

- Les pictogrammes de la maquette (`Picto`, tirés de Hugeicons) : jamais `→`, `›`, `⌄`, `×`, `•••` ou ✨ comme icône.
  Les fonctions se disent par un pictogramme seul, sans pastille de couleur.
- Le mouvement répond à une action (ouvrir, confirmer). Pas d'animation d'entrée sur les blocs ou les lignes.
  `prefers-reduced-motion` est toujours respecté.

## Mots

- Le verbe exact : « Copier le lien », « Renvoyer les billets », « Créer le tarif ».
- Pas de flèche « → » ni de tiret long décoratif. Une information par colonne, ou une phrase. Le point médian « · »
  reste toléré dans le sous-titre d'une ligne (détails secondaires), jamais dans un titre, un libellé ou entre deux
  chiffres.
- Typographie française : apostrophes courbes, espaces insécables avant « : ; ? ! € % ».
- Les frais de service et Mollie restent discrets : une note en petit, jamais une section, un tableau ni un calculateur.
- Chaque nouveau texte dans les 7 langues (`packages/i18n`). Le navigateur ne reçoit que les espaces de textes de la
  partie visitée : un composant `"use client"` qui en lit un nouveau l'ajoute à `apps/app/src/i18n/browser.ts` (le test
  `browser-texts.test.ts` nomme l'oubli). Un paquet partagé avec le navigateur se déclare sans effet de bord
  (`"sideEffects": false`), sinon tout ce qu'il contient part avec la page.
