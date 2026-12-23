import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import fr from "../../../../packages/i18n/messages/fr.json";
import { SeatingEditor } from "@/app/o/[orgSlug]/events/[eventId]/seating/SeatingEditor";
import { QuestionsManager } from "@/app/o/[orgSlug]/events/[eventId]/tickets/QuestionsManager";
import { TiersEditor } from "@/app/o/[orgSlug]/events/[eventId]/tickets/TiersEditor";
import { DataTable } from "@/components/ui/DataTable";
import { Fr } from "./intl";

const actions = vi.hoisted(() => {
  const ok = () => async () => ({ ok: true, data: {} });
  return Object.fromEntries(
    [
      "questionCommandAction",
      "saveQuestionAction",
      "saveTiersAction",
      "seatingBlockAction",
      "seatingBlockDeleteAction",
      "seatingCategoryAddAction",
      "seatingCategoryUpdateAction",
      "seatingCommandAction",
      "seatingDistributorAction",
      "seatingLayoutApplyAction",
      "seatingLayoutDeleteAction",
      "seatingLayoutSaveAction",
      "seatingLayoutSearchAction",
      "seatingMoveAction",
      "seatingPhotoAction",
      "seatingPhotoApplyAction",
      "seatingSeatAction",
      "seatingTemplateAction",
      "seatingViewAction",
    ].map((name) => [name, vi.fn(ok())]),
  );
});
vi.mock("@/app/o/[orgSlug]/events/actions", () => actions);
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));

// nouvelle charte, lot 7 : la fin de la billetterie (paliers de prix, questions) et le choix du modèle d'un plan de salle
const all = fr as unknown as Record<string, Record<string, string>>;
const norm = (s: string) => s.replace(/\s+/g, " ").trim();

describe("paliers de prix", () => {
  it("le titre comme « Limiter par personne » (16 px, graisse 500), l'aide en gris, les paliers aux coins de la charte, les libellés comme ceux des champs", () => {
    const { container } = render(
      <Fr>
        <TiersEditor
          orgSlug="club"
          eventId="e1"
          ticketTypeId="tt1"
          initial={[
            {
              id: "p1",
              name: "Prévente",
              price: "20",
              startsAtLocal: "",
              endsAtLocal: "",
              quantityLimit: "",
              sold: 0,
            },
          ]}
          enabled
          locked={false}
        />
      </Fr>,
    );
    const title = screen.getByRole("heading", { name: all.tiers!.title! });
    expect(title.className).toContain("text-[1rem]");
    expect(title.className).toContain("font-medium");
    expect(title.className).not.toContain("font-semibold");
    const item = container.querySelector("ol > li") as HTMLElement;
    expect(item.className).toContain("evoly-corner");
    expect(item.className).toContain("rounded-[var(--r-md)]");
    const labels = item.querySelectorAll("label");
    expect(labels.length).toBeGreaterThan(0);
    for (const label of labels) {
      expect(label.className).toContain("text-[length:var(--label-size)]");
      expect(label.className).not.toContain("text-xs");
    }
  });
});

describe("questions de l'acheteur", () => {
  const draw = (
    questions: Parameters<typeof QuestionsManager>[0]["questions"],
  ) =>
    render(
      <Fr>
        <QuestionsManager
          orgSlug="club"
          eventId="e1"
          questions={questions}
          ticketTypes={[{ id: "t1", name: "Fosse" }]}
          readOnly={false}
        />
      </Fr>,
    );
  const intro = norm(all.questions!.intro!);

  it("sans question, l'explication n'apparaît qu'une fois, dans l'état vide, avec son pictogramme", () => {
    const { container } = draw([]);
    const found = [...container.querySelectorAll("p, span, div")].filter(
      (el) => el.children.length === 0 && norm(el.textContent ?? "") === intro,
    );
    expect(found).toHaveLength(1);
    expect(
      screen
        .getByText(all.questions!.emptyTitle!)
        .parentElement!.querySelector("svg"),
    ).not.toBeNull();
  });

  it("avec des questions, l'explication au-dessus du tableau, en 14 px gris ; la question en graisse 500", () => {
    draw([
      {
        id: "q1",
        label: "Régime alimentaire",
        helpText: null,
        type: "TEXT",
        options: null,
        required: false,
        scope: "ORDER",
        ticketTypeIds: [],
        archived: false,
        answers: 0,
      },
    ]);
    const p = screen.getByText((c) => norm(c) === intro);
    expect(p.className).toContain("text-[0.875rem]");
    expect(p.className).toContain("text-ink-soft");
    expect(screen.getAllByText("Régime alimentaire")[0]!.className).toContain(
      "font-medium",
    );
  });
});

describe("plan de salle : le choix du modèle", () => {
  it("cartes plates de la maquette (filet de 1 px, 2 px d'encre une fois choisie), panneau des dimensions sans fond, champs alignés par le bas", () => {
    const { container } = render(
      <Fr>
        <SeatingEditor
          orgSlug="club"
          eventId="e1"
          state={
            {
              mode: "ASSIGNED",
              allowChoice: true,
              template: null,
              focus: null,
              categories: [],
              ticketTypes: [],
              blocks: [],
              rows: [],
              seats: [],
              hasSales: false,
            } as never
          }
          layouts={[]}
          heat={null}
          photoEnabled={false}
          readOnly={false}
        />
      </Fr>,
    );
    const radios = container.querySelectorAll<HTMLInputElement>(
      'input[type="radio"][name="template"]',
    );
    expect(radios.length).toBeGreaterThan(1);
    const cards = [...radios].map((r) => r.closest("label")!);
    const chosen = cards.filter((c) =>
      c.className.includes("shadow-[inset_0_0_0_1px_var(--ink)]"),
    );
    expect(chosen).toHaveLength(1);
    expect(chosen[0]!.querySelector("input")!.checked).toBe(true);
    for (const c of cards) {
      expect(c.className).toContain("rounded-[var(--r-lg)]");
      expect(c.className).not.toContain("bg-surface-raised");
    }
    const dims = container.querySelector('[aria-labelledby="tpl-dims"]')!;
    expect(dims.className).not.toContain("bg-surface-raised");
    expect(dims.className).toContain("rounded-[var(--r-md)]");
    expect(dims.querySelector(".grid-cols-2")!.className).toContain(
      "items-end",
    );
    expect(container.innerHTML).not.toContain("bg-lilas");
  });
});

describe("tableau commun au téléphone, en fiches", () => {
  it("titre 15 px en graisse 500, détails en 14 px avec leur intitulé gris ; l'alignement à droite ne vaut que pour le tableau", () => {
    render(
      <Fr>
        <DataTable
          rows={[{ id: "1", name: "Hugo Lambert", sent: "21 déc." }]}
          columns={[
            { key: "name", header: "Invité", mobile: "title" },
            { key: "sent", header: "Envoyé le", align: "right" },
          ]}
          getRowId={(r) => r.id}
          caption="Billets offerts"
        />
      </Fr>,
    );
    const title = screen.getByText("Hugo Lambert").closest("td")!;
    expect(title.className).toContain("max-md:text-[0.9375rem]");
    expect(title.className).toContain("max-md:font-medium");
    expect(title.className).not.toContain("font-semibold");
    const meta = screen.getByText("21 déc.").closest("td")!;
    expect(meta.className).toContain("max-md:text-[0.875rem]");
    expect(meta.className).toContain("max-md:before:text-ink-soft");
    expect(meta.className.split(/\s+/)).toContain("md:text-right");
    expect(meta.className.split(/\s+/)).not.toContain("text-right");
  });
});
