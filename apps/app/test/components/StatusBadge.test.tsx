import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import fr from "../../../../packages/i18n/messages/fr.json";
import { EventStatusBadge, opensLater } from "@/components/events/StatusBadge";
import { Fr } from "./intl";

const days = (n: number) => new Date(Date.now() + n * 86_400_000);
const event = (salesStartAt: Date | null, publishAt: Date | null) => ({
  status: "PUBLISHED" as const,
  salesStartAt,
  publishAt,
});

describe("statut d'un événement publié mais pas encore ouvert (RG-PRG-01)", () => {
  it("la plus tardive de sa mise en ligne et de l'ouverture de ses ventes, tant qu'elle est à venir", () => {
    const [soon, later] = [days(2), days(4)];
    expect(opensLater(event(null, null))).toBeNull();
    expect(opensLater(event(days(-2), days(-1)))).toBeNull();
    expect(opensLater(event(soon, later))).toBe(later);
    expect(opensLater(event(later, soon))).toBe(later);
    expect(opensLater(event(soon, days(-1)))).toBe(soon);
    expect(opensLater({ ...event(soon, later), status: "DRAFT" })).toBeNull();
  });

  it("« Programmé » jusque-là, « En vente » ensuite ; un brouillon reste « Brouillon », même avec une date", () => {
    const shown = (e: Parameters<typeof EventStatusBadge>[0]) => {
      const r = render(
        <Fr>
          <EventStatusBadge {...e} />
        </Fr>,
      );
      const text = r.container.textContent;
      r.unmount();
      return text;
    };
    const status = fr.events.status as Record<string, string>;
    expect(shown(event(null, days(3)))).toBe(status.SCHEDULED);
    expect(shown(event(days(3), null))).toBe(status.SCHEDULED);
    expect(shown(event(null, days(-1)))).toBe(status.PUBLISHED);
    expect(shown({ status: "DRAFT", publishAt: days(3) })).toBe(status.DRAFT);
    // RG-ONB-03 : des billets payants, et Mollie pas encore prêt : la page est en ligne, rien ne s'y vend encore
    expect(shown({ status: "PUBLISHED", awaiting: true })).toBe(status.ONLINE);
    expect(
      shown({ status: "PUBLISHED", awaiting: true, publishAt: days(3) }),
    ).toBe(status.SCHEDULED);
    expect(shown({ status: "SALES_PAUSED", awaiting: true })).toBe(
      status.SALES_PAUSED,
    );
    expect(shown({ status: "DRAFT", awaiting: true })).toBe(status.DRAFT);
    expect(screen.queryByText(status.SCHEDULED!)).toBeNull();
  });
});
