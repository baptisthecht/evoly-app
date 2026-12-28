import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ProspectSource } from "@/app/admin/prospection/ProspectSource";

// la source d'un e-mail de prospection est un texte libre : [texte, adresses cliquables attendues]
const cas: [string, string[]][] = [
  ["Compte créé sur Evoly le 26 décembre 2026", []],
  ["https://exemple.fr/agenda", ["https://exemple.fr/agenda"]],
  [
    "https://exemple.fr/agenda (lu le 28/12/2026)",
    ["https://exemple.fr/agenda"],
  ],
  [
    "Agenda (https://exemple.fr/agenda?mois=2), page lue.",
    ["https://exemple.fr/agenda?mois=2"],
  ],
  [
    "https://exemple.fr/a, puis https://exemple.fr/b_(salle).",
    ["https://exemple.fr/a", "https://exemple.fr/b_(salle)"],
  ],
  ["javascript:alert(1)", []],
];

describe("source d'un e-mail de prospection", () => {
  it.each(cas)("%s : seules les adresses sont des liens", (source, liens) => {
    const { container } = render(<ProspectSource source={source} />);
    expect(container.textContent).toBe(source);
    expect(
      screen.queryAllByRole("link").map((a) => a.getAttribute("href")),
    ).toEqual(liens);
  });
});
