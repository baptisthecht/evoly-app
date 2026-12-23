import { getTranslations } from "next-intl/server";
import { cn } from "@/components/ui/cn";

export async function Steps({ current }: { current: 1 | 2 | 3 }) {
  const t = await getTranslations("onboarding");
  const steps = [t("stepOrganization"), t("stepPayments"), t("stepFirstEvent")];
  // trois traits fins : l'encre jusqu'à l'étape en cours, le filet ensuite ; le nom de l'étape en 13 px
  return (
    <ol className="mb-8 grid grid-cols-3 gap-2" aria-label={t("stepsLabel")}>
      {steps.map((label, i) => {
        const n = i + 1;
        return (
          <li key={label} aria-current={n === current ? "step" : undefined}>
            <span
              className={cn(
                "block h-1 rounded-full",
                n <= current ? "bg-ink" : "bg-[var(--line)]",
              )}
            />
            <span
              className={cn(
                "mt-2 block text-[0.8125rem] leading-snug",
                n === current ? "font-medium text-ink" : "text-ink-muted",
              )}
            >
              {n}. {label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
