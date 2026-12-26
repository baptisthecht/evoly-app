"use client";

import {
  COLOR_STYLE_PALETTES,
  COLOR_STYLES,
  DEFAULT_SECTIONS,
  MAX_BUTTON_LABEL,
  MAX_GALLERY_IMAGES,
  PAGE_FONTS,
  PAGE_LAYOUTS,
  PALETTE,
  type PageLayout,
  type PageSection,
} from "@evoly/core";
import { BRAND_FONTS } from "@evoly/ui";
import { orgInitials } from "@/components/shell/initials";
import { contrastRatio } from "@evoly/ui";
import { useTranslations } from "next-intl";
import {
  type CSSProperties,
  type ReactNode,
  useEffect,
  useId,
  useMemo,
  useState,
} from "react";
import { FormError, useActionForm } from "@/components/forms";
import { Button, buttonClass } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Card";
import {
  choiceCardClass,
  segClass,
  segItemClass,
} from "@/components/ui/Controls";
import { Field, Input } from "@/components/ui/Field";
import { FontSelect, type FontOption } from "@/components/ui/FontSelect";
import { Picto } from "@/components/ui/Picto";
import { cn } from "@/components/ui/cn";
import { useHydrated } from "@/components/useHydrated";
import type { ActionState } from "@/server/guard";
import { AppearanceMedia, type MediaKind } from "./AppearanceMedia";
import { AppearancePreview } from "./AppearancePreview";
import { colorsOf, uploadFile } from "./BrandClient";
import type { PreviewEvent } from "./previewData";

/** Les réglages de l'Apparence (maquette, « La personnalisation ») ; vide : Evoly, ou pour un événement, la marque. */
export interface AppearanceValues {
  layout: string;
  colorStyle: string;
  primaryColor: string;
  accentColor: string;
  backgroundColor: string;
  radius: string;
  headingFont: string;
  bodyFont: string;
  pageSections: PageSection[] | null;
  buttonLabel: string;
}

/** Les groupes de la page : un événement garde ceux de la marque, ou change un groupe entier. */
export type AppearanceGroup =
  "layout" | "fonts" | "colors" | "shapes" | "sections" | "button";
const GROUPS: Record<AppearanceGroup, (keyof AppearanceValues)[]> = {
  layout: ["layout"],
  fonts: ["headingFont", "bodyFont"],
  colors: ["colorStyle", "primaryColor", "accentColor", "backgroundColor"],
  shapes: ["radius"],
  sections: ["pageSections"],
  button: ["buttonLabel"],
};

export interface EventImages {
  coverImageUrl: string | null;
  posterImageUrl: string | null;
  galleryImageUrls: string[];
  pageBackground: string | null;
}

interface Identity {
  displayName: string;
  logoUrl: string;
  organizationName: string;
}

interface State {
  values: AppearanceValues;
  own: Record<AppearanceGroup, boolean>;
  identity: Identity | null;
  images: EventImages | null;
}

const HEX = /^#[0-9a-fA-F]{6}$/;
/** Pour un événement, les choix d'Evoly s'écrivent : vides, ils suivraient la marque. */
const EVOLY_SHAPE = "evoly";
const EVOLY_FONT = "stack-sans";
/** Une valeur de la marque reprise par un événement : son choix d'Evoly (vide) s'écrit. */
const explicitEvoly = (k: keyof AppearanceValues, value: unknown) =>
  value !== ""
    ? value
    : k === "headingFont" || k === "bodyFont"
      ? EVOLY_FONT
      : k === "radius"
        ? EVOLY_SHAPE
        : value;
const SHAPES = ["square", "soft", "medium", ""] as const;
const SECTION_KEYS = DEFAULT_SECTIONS.map((s) => s.key);

/**
 * Réglages d'avant les styles prêts (RG-BRD-07) : sans style, les boutons prenaient la couleur de l'en-tête. L'éditeur
 * les montre dans le style Evoly, la couleur des boutons écrite : le rendu reste le même une fois enregistré.
 */
export function normalizeColors(v: AppearanceValues): AppearanceValues {
  if (v.colorStyle) return v;
  return {
    ...v,
    colorStyle: "evoly",
    accentColor:
      v.accentColor || (HEX.test(v.primaryColor) ? v.primaryColor : ""),
  };
}

const sameValues = (a: State, b: State) =>
  JSON.stringify(a) === JSON.stringify(b);

/** L'éditeur de l'Apparence : la marque (avec son logo et son nom) ou un événement (avec ses images). */
export function AppearanceEditor({
  mode,
  orgSlug,
  eventId,
  initial,
  brand,
  own: initialOwn,
  identity,
  images,
  fonts: initialFonts,
  preview,
  publicUrl,
  action,
  readOnly = false,
}: {
  mode: "brand" | "event";
  orgSlug: string;
  eventId?: string;
  /** Les réglages enregistrés : ceux de la marque, ou ceux de l'événement (vides : comme la marque). */
  initial: AppearanceValues;
  /** Pour un événement : les réglages de la marque, montrés tant qu'un groupe la suit. */
  brand?: AppearanceValues;
  own?: Record<AppearanceGroup, boolean>;
  identity?: Identity;
  images?: EventImages;
  fonts: { id: string; name: string }[];
  preview: PreviewEvent;
  publicUrl: string | null;
  action: (state: ActionState, form: FormData) => Promise<ActionState>;
  readOnly?: boolean;
}) {
  const t = useTranslations("appearance");
  const tb = useTranslations("brand");
  const hydrated = useHydrated();
  const event = mode === "event";
  const start: State = useMemo(
    () => ({
      values: normalizeColors(initial),
      own: initialOwn ?? {
        layout: true,
        fonts: true,
        colors: true,
        shapes: true,
        sections: true,
        button: true,
      },
      identity: identity ?? null,
      images: images ?? null,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const [saved, setSaved] = useState<State>(start);
  const [s, setS] = useState<State>(start);
  const [fonts, setFonts] = useState(initialFonts);
  const [busy, setBusy] = useState<string | null>(null);
  // ce que montre l'aperçu (maquette, « Aperçu ») : la page, l'e-mail de commande, le billet PDF ou le pass
  const [view, setView] = useState<"page" | MediaKind>("page");
  const [uploadError, setUploadError] = useState<string | null>(null);
  // à l'import du logo, ses deux couleurs dominantes, proposées (cahier des charges, marque)
  const [suggested, setSuggested] = useState<string[]>([]);
  const { state, pending, formProps } = useActionForm(action, null);
  const dirty = !sameValues(s, saved);
  // enregistré : le nouvel état devient la référence de « Annuler »
  useEffect(() => {
    if (state?.ok) setSaved(s);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);
  const brandValues = brand ? normalizeColors(brand) : null;
  /** Les valeurs montrées : celles de l'événement pour un groupe qu'il change, sinon celles de la marque. */
  const shown = (g: AppearanceGroup): AppearanceValues =>
    event && !s.own[g] && brandValues ? brandValues : s.values;
  const v: AppearanceValues = {
    ...s.values,
    ...(Object.fromEntries(
      (Object.keys(GROUPS) as AppearanceGroup[]).flatMap((g) =>
        GROUPS[g].map((k) => [k, shown(g)[k]]),
      ),
    ) as Partial<AppearanceValues>),
  };
  const change = (g: AppearanceGroup, patch: Partial<AppearanceValues>) =>
    setS((x) => ({
      ...x,
      own: { ...x.own, [g]: true },
      // un groupe qui quitte la marque part de ses valeurs, puis prend le changement
      values: {
        ...x.values,
        ...(event && !x.own[g] && brandValues
          ? Object.fromEntries(
              GROUPS[g].map((k) => [k, explicitEvoly(k, brandValues[k])]),
            )
          : {}),
        ...patch,
      },
    }));
  const backToBrand = (g: AppearanceGroup) =>
    setS((x) => ({ ...x, own: { ...x.own, [g]: false } }));
  const sections: PageSection[] =
    v.pageSections ?? DEFAULT_SECTIONS.map((x) => ({ ...x }));
  // la marque sans logo : ses initiales, aux couleurs de l'en-tête (comme sur la page de l'organisation)
  const stylePalette =
    v.colorStyle && v.colorStyle !== "evoly"
      ? COLOR_STYLE_PALETTES[v.colorStyle as keyof typeof COLOR_STYLE_PALETTES]
      : null;
  const markBg =
    stylePalette?.mark ??
    (HEX.test(v.primaryColor) ? v.primaryColor : PALETTE.charbon);
  const mark = {
    "--mark": markBg,
    "--mark-ink":
      stylePalette?.markInk ??
      (contrastRatio(markBg, PALETTE.charbon) >=
      contrastRatio(markBg, PALETTE.blanc)
        ? PALETTE.charbon
        : PALETTE.blanc),
  } as CSSProperties;

  const upload = async (
    file: File | undefined,
    kind: "logo" | "cover" | "poster" | "gallery" | "font",
  ) => {
    if (!file) return null;
    setBusy(kind);
    setUploadError(null);
    const res = await uploadFile(orgSlug, file, kind, eventId);
    setBusy(null);
    if (res.error || (!res.url && !res.key)) {
      setUploadError(
        tb.has(`upload_${res.error}`)
          ? tb(`upload_${res.error}`)
          : tb("upload_UNKNOWN"),
      );
      return null;
    }
    return res;
  };

  // ce qui part à l'enregistrement : pour un événement, un groupe qui suit la marque part vide
  const sent = (k: keyof AppearanceValues) => {
    const g = (Object.keys(GROUPS) as AppearanceGroup[]).find((x) =>
      GROUPS[x].includes(k),
    )!;
    if (event && !s.own[g]) return "";
    const value = s.values[k];
    return k === "pageSections"
      ? JSON.stringify(value ?? sections)
      : String(value ?? "");
  };

  const status = (g: AppearanceGroup) =>
    event ? (
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
        <Badge dot>{s.own[g] ? t("changedHere") : t("likeBrand")}</Badge>
        {s.own[g] && brandValues ? (
          <button
            type="button"
            onClick={() => backToBrand(g)}
            className="text-sm font-medium underline underline-offset-[0.28em]"
          >
            {t("backToBrand")}
          </button>
        ) : null}
      </div>
    ) : null;

  const hasPoster = !!s.images?.posterImageUrl;
  const fontOptions = (role: "heading" | "body"): FontOption[] => {
    const evoly = PAGE_FONTS["stack-sans"];
    const list: FontOption[] = [
      {
        value: event ? EVOLY_FONT : "",
        label: t("fontEvoly"),
        family: role === "heading" ? evoly.family : evoly.bodyFamily,
      },
      ...Object.entries(PAGE_FONTS)
        .filter(([k, f]) => k !== "stack-sans" && f[role])
        .map(([k, f]) => ({ value: k, label: f.label, family: f.family })),
      ...fonts.map((f) => ({
        value: `custom:${f.id}`,
        label: f.name,
        family: `"Evoly ${f.id}", ${evoly.bodyFamily}`,
      })),
    ];
    // une police d'avant les polices prêtes reste choisie, sous son nom
    const current = role === "heading" ? v.headingFont : v.bodyFont;
    if (current && !list.some((o) => o.value === current)) {
      const legacy =
        current in BRAND_FONTS
          ? BRAND_FONTS[current as keyof typeof BRAND_FONTS]
          : null;
      list.push({
        value: current,
        label: legacy?.label ?? current,
        family: legacy?.family ?? evoly.bodyFamily,
      });
    }
    return list;
  };
  // les polices de la liste, chacune dans sa typographie
  const fontFaces = [
    ...Object.values(PAGE_FONTS).flatMap((f) =>
      f.web
        ? [
            `@font-face{font-family:${f.family.split(",")[0]};src:url(/fonts/brand/${f.web}) format("woff");font-weight:${f.weight};font-display:swap}`,
          ]
        : [],
    ),
    ...fonts.map(
      (f) =>
        `@font-face{font-family:"Evoly ${f.id}";src:url(/api/public/fonts/${f.id});font-display:swap}`,
    ),
  ].join("");

  const phone = (
    <AppearancePreview
      brand={{
        layout: v.layout || null,
        colorStyle: v.colorStyle || null,
        primaryColor: v.primaryColor || null,
        accentColor: v.accentColor || null,
        backgroundColor: v.backgroundColor || null,
        radius: v.radius || null,
        headingFont: v.headingFont || null,
        bodyFont: v.bodyFont || null,
        pageSections: sections,
        buttonLabel: v.buttonLabel || null,
      }}
      event={{
        ...preview,
        orgName: s.identity?.displayName || preview.orgName,
      }}
      images={{
        coverImageUrl: s.images
          ? s.images.coverImageUrl
          : preview.coverImageUrl,
        posterImageUrl: s.images
          ? s.images.posterImageUrl
          : preview.posterImageUrl,
        pageBackground: s.images?.pageBackground ?? null,
      }}
    />
  );

  // les aperçus faits par le serveur : les réglages montrés, et ce qui n'est pas encore enregistré (logo, images)
  const hex = (c: string) => (HEX.test(c) ? c : null);
  const mediaInput = {
    mode,
    eventId: (event ? eventId : preview.id) ?? null,
    look: {
      layout: v.layout || null,
      colorStyle: v.colorStyle || null,
      primaryColor: hex(v.primaryColor),
      accentColor: hex(v.accentColor),
      backgroundColor: hex(v.backgroundColor),
      radius: v.radius || null,
      headingFont: v.headingFont || null,
    },
    ...(s.identity
      ? {
          displayName: s.identity.displayName || null,
          logoUrl: s.identity.logoUrl || null,
        }
      : {}),
    ...(s.images
      ? {
          coverImageUrl: s.images.coverImageUrl,
          posterImageUrl: s.images.posterImageUrl,
        }
      : {}),
  };

  return (
    <form
      {...formProps}
      noValidate
      className="grid gap-x-16 lg:grid-cols-[minmax(0,1fr)_19.5rem]"
    >
      <fieldset disabled={readOnly} className="min-w-0">
        <legend className="sr-only">{t("title")}</legend>
        <FormError state={state} />
        {(Object.keys(s.values) as (keyof AppearanceValues)[]).map((k) => (
          <input key={k} type="hidden" name={k} value={sent(k)} />
        ))}
        {s.identity ? (
          <>
            <input
              type="hidden"
              name="displayName"
              value={s.identity.displayName}
            />
            <input type="hidden" name="logoUrl" value={s.identity.logoUrl} />
          </>
        ) : null}
        {s.images ? (
          <>
            <input
              type="hidden"
              name="coverImageUrl"
              value={s.images.coverImageUrl ?? ""}
            />
            <input
              type="hidden"
              name="posterImageUrl"
              value={s.images.posterImageUrl ?? ""}
            />
            <input
              type="hidden"
              name="galleryImageUrls"
              value={JSON.stringify(s.images.galleryImageUrls)}
            />
            <input
              type="hidden"
              name="pageBackground"
              value={s.images.pageBackground ?? ""}
            />
          </>
        ) : null}

        {s.identity ? (
          <Sec
            id="ap-identity"
            title={t("identityTitle")}
            text={t("identityText")}
          >
            <div className="flex items-start gap-4">
              <span
                className="grid size-20 flex-none place-items-center overflow-hidden rounded-[var(--r-md)] bg-surface-sunken [corner-shape:var(--corner)]"
                style={mark}
              >
                {s.identity.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={s.identity.logoUrl}
                    alt={tb("logoAlt")}
                    className="max-h-16 max-w-16 object-contain"
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className="grid size-16 place-items-center rounded-[var(--r-md)] bg-[var(--mark)] text-[1.4rem] font-semibold text-[var(--mark-ink)] [corner-shape:var(--corner)]"
                  >
                    {orgInitials(
                      s.identity.displayName || s.identity.organizationName,
                    )}
                  </span>
                )}
              </span>
              <div className="grid min-w-0 gap-0.5">
                <p className="font-medium">{tb("logo")}</p>
                <p className="text-sm text-ink-muted">{t("logoHint")}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <label
                    className={buttonClass(
                      "secondary",
                      "sm",
                      "cursor-pointer focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--focus-ring)]",
                    )}
                  >
                    {busy === "logo"
                      ? tb("uploading")
                      : s.identity.logoUrl
                        ? t("replace")
                        : t("addLogo")}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/svg+xml"
                      className="sr-only"
                      data-testid="logo-input"
                      onChange={async (e) => {
                        const res = await upload(e.target.files?.[0], "logo");
                        if (!res?.url) return;
                        setS((x) => ({
                          ...x,
                          identity: { ...x.identity!, logoUrl: res.url! },
                        }));
                        const colors = await colorsOf(res.url).catch(() => []);
                        setSuggested(colors.slice(0, 2));
                        // sans couleurs choisies, les deux du logo : l'en-tête, puis les boutons
                        if (colors[0] && !v.primaryColor && !v.accentColor)
                          change("colors", {
                            primaryColor: colors[0],
                            ...(colors[1] ? { accentColor: colors[1] } : {}),
                          });
                      }}
                    />
                  </label>
                  {s.identity.logoUrl ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setS((x) => ({
                          ...x,
                          identity: { ...x.identity!, logoUrl: "" },
                        }))
                      }
                    >
                      {t("remove")}
                    </Button>
                  ) : null}
                </div>
              </div>
            </div>
            <Field label={tb("displayName")} htmlFor="ap-name">
              <Input
                id="ap-name"
                value={s.identity.displayName}
                placeholder={s.identity.organizationName}
                maxLength={80}
                onChange={(e) =>
                  setS((x) => ({
                    ...x,
                    identity: { ...x.identity!, displayName: e.target.value },
                  }))
                }
              />
            </Field>
          </Sec>
        ) : null}

        <Sec
          id="ap-layout"
          title={t("layoutTitle")}
          text={event ? t("layoutTextEvent") : t("layoutTextBrand")}
          status={status("layout")}
        >
          <div
            role="radiogroup"
            aria-label={t("layoutTitle")}
            className="grid grid-cols-2 gap-3 sm:grid-cols-4"
          >
            {PAGE_LAYOUTS.map((key) => {
              const off = event && key === "poster" && !hasPoster;
              const on = (v.layout || "color") === key;
              return (
                <label
                  key={key}
                  className={cn(
                    choiceCardClass(on),
                    "relative justify-items-center gap-2 px-2 py-3 text-center",
                    off && "cursor-not-allowed opacity-60",
                  )}
                >
                  <input
                    type="radio"
                    name="ap-layout-choice"
                    className="absolute top-2 left-2"
                    checked={on}
                    disabled={off}
                    onChange={() => change("layout", { layout: key })}
                  />
                  <LayoutThumb layout={key} />
                  <span className="text-sm font-medium">
                    {t(`layout_${key}`)}
                  </span>
                  {key === "poster" ? (
                    <span className="text-[0.8125rem] leading-[1.4] text-ink-muted">
                      {event
                        ? hasPoster
                          ? null
                          : t("posterFirst")
                        : t("posterFallback")}
                    </span>
                  ) : null}
                </label>
              );
            })}
          </div>
        </Sec>

        {s.images ? (
          <Sec id="images" title={t("imagesTitle")} text={t("imagesText")}>
            <ImageLine
              title={t("photoTitle")}
              hint={t("photoHint")}
              url={s.images.coverImageUrl}
              busy={busy === "cover"}
              addLabel={t("addPhoto")}
              replaceLabel={t("replace")}
              removeLabel={t("remove")}
              uploadingLabel={tb("uploading")}
              onFile={async (file) => {
                const res = await upload(file, "cover");
                if (res?.url)
                  setS((x) => ({
                    ...x,
                    images: { ...x.images!, coverImageUrl: res.url! },
                  }));
              }}
              onRemove={() =>
                setS((x) => ({
                  ...x,
                  images: { ...x.images!, coverImageUrl: null },
                }))
              }
            />
            <ImageLine
              poster
              title={t("posterTitle")}
              hint={t("posterHint")}
              url={s.images.posterImageUrl}
              busy={busy === "poster"}
              addLabel={t("addPoster")}
              replaceLabel={t("replace")}
              removeLabel={t("remove")}
              uploadingLabel={tb("uploading")}
              onFile={async (file) => {
                const res = await upload(file, "poster");
                if (res?.url)
                  setS((x) => ({
                    ...x,
                    images: { ...x.images!, posterImageUrl: res.url! },
                  }));
              }}
              onRemove={() =>
                setS((x) => ({
                  ...x,
                  images: { ...x.images!, posterImageUrl: null },
                  // sans affiche, la disposition « Affiche » ne tient plus : l'en-tête de couleur
                  values:
                    x.values.layout === "poster"
                      ? { ...x.values, layout: "" }
                      : x.values,
                }))
              }
            />
            <div className="grid gap-3">
              <div className="flex items-baseline justify-between gap-3">
                <p className="font-medium">{t("galleryTitle")}</p>
                <p className="text-sm text-ink-muted tabular-nums">
                  {t("galleryCount", {
                    count: s.images.galleryImageUrls.length,
                    max: MAX_GALLERY_IMAGES,
                  })}
                </p>
              </div>
              <ul className="flex flex-wrap gap-2">
                {s.images.galleryImageUrls.map((url, i) => (
                  <li key={url} className="relative">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={url}
                      alt={t("galleryAlt", { n: i + 1 })}
                      className="size-[4.5rem] rounded-[var(--r-md)] object-cover [corner-shape:var(--corner)]"
                    />
                    <button
                      type="button"
                      aria-label={t("galleryRemove", { n: i + 1 })}
                      onClick={() =>
                        setS((x) => ({
                          ...x,
                          images: {
                            ...x.images!,
                            galleryImageUrls: x.images!.galleryImageUrls.filter(
                              (u) => u !== url,
                            ),
                          },
                        }))
                      }
                      className="absolute -top-2 -right-2 grid size-6 place-items-center rounded-full bg-surface-inverse text-ink-inverse"
                    >
                      <Picto
                        name="i-close"
                        className="size-3.5"
                        strokeWidth={2.25}
                      />
                    </button>
                  </li>
                ))}
                {s.images.galleryImageUrls.length < MAX_GALLERY_IMAGES ? (
                  <li>
                    <label className="grid size-[4.5rem] cursor-pointer place-items-center content-center gap-1 rounded-[var(--r-md)] bg-surface-sunken text-xs leading-none font-medium text-ink-soft [corner-shape:var(--corner)] focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--focus-ring)]">
                      <Picto name="i-plus" className="size-5" />
                      {busy === "gallery" ? "…" : t("galleryAdd")}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="sr-only"
                        onChange={async (e) => {
                          const res = await upload(
                            e.target.files?.[0],
                            "gallery",
                          );
                          if (res?.url)
                            setS((x) => ({
                              ...x,
                              images: {
                                ...x.images!,
                                galleryImageUrls: [
                                  ...x.images!.galleryImageUrls,
                                  res.url!,
                                ],
                              },
                            }));
                        }}
                      />
                    </label>
                  </li>
                ) : null}
              </ul>
            </div>
            <div className="grid gap-3">
              <p className="font-medium" id="ap-bg-label">
                {t("backgroundTitle")}
              </p>
              <div
                role="radiogroup"
                aria-labelledby="ap-bg-label"
                className={segClass}
              >
                {(["none", "photo"] as const).map((key) => (
                  <label key={key} className={segItemClass}>
                    <input
                      type="radio"
                      name="ap-bg-choice"
                      className="sr-only"
                      checked={(s.images!.pageBackground ?? "none") === key}
                      onChange={() =>
                        setS((x) => ({
                          ...x,
                          images: {
                            ...x.images!,
                            pageBackground: key === "none" ? null : key,
                          },
                        }))
                      }
                    />
                    {t(`background_${key}`)}
                  </label>
                ))}
              </div>
            </div>
          </Sec>
        ) : null}

        <Sec
          id="ap-fonts"
          title={t("fontsTitle")}
          text={t("fontsText")}
          status={status("fonts")}
        >
          <style>{fontFaces}</style>
          <div className="grid gap-4 sm:grid-cols-2">
            {(["headingFont", "bodyFont"] as const).map((k) => (
              <Field key={k} label={t(k)} htmlFor={`ap-${k}`}>
                <FontSelect
                  id={`ap-${k}`}
                  name={`ap-${k}-choice`}
                  value={v[k] || (event ? EVOLY_FONT : "")}
                  options={fontOptions(
                    k === "headingFont" ? "heading" : "body",
                  )}
                  onChange={(value) => change("fonts", { [k]: value })}
                />
              </Field>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <label
              className={buttonClass(
                "secondary",
                "sm",
                "cursor-pointer focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--focus-ring)]",
              )}
            >
              {busy === "font" ? null : (
                <Picto name="i-upload" className="size-4" />
              )}
              {busy === "font" ? tb("uploading") : t("importFont")}
              <input
                type="file"
                accept=".woff2,.otf,.ttf,font/woff2,font/otf,font/ttf"
                className="sr-only"
                onChange={async (e) => {
                  const res = await upload(e.target.files?.[0], "font");
                  if (res?.key && res.id) {
                    setFonts((f) => [
                      ...f,
                      { id: res.id!, name: res.name ?? res.id! },
                    ]);
                    change("fonts", { headingFont: res.key });
                  }
                }}
              />
            </label>
            <span className="text-sm text-ink-muted">
              {t("importFontHint")}
            </span>
          </div>
        </Sec>

        <Sec
          id="ap-colors"
          title={t("colorsTitle")}
          text={t("colorsText")}
          status={status("colors")}
        >
          <div
            className="flex flex-wrap gap-2"
            role="group"
            aria-label={t("stylesLabel")}
          >
            {COLOR_STYLES.map((key) => {
              const p = key === "evoly" ? null : COLOR_STYLE_PALETTES[key];
              const on = v.colorStyle === key;
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={on}
                  onClick={() =>
                    change("colors", {
                      colorStyle: key,
                      accentColor: "",
                      backgroundColor: "",
                      primaryColor: key === "evoly" ? v.primaryColor : "",
                    })
                  }
                  className={cn(
                    "evoly-corner inline-flex min-h-[2.125rem] items-center gap-2 rounded-full px-3 text-[0.8125rem] font-medium",
                    on
                      ? "bg-surface-inverse text-ink-inverse"
                      : "bg-surface ring-1 ring-line-strong ring-inset hover:ring-ink-mute",
                  )}
                >
                  <span
                    aria-hidden="true"
                    className="size-4 flex-none rounded-full ring-1 ring-line"
                    style={{
                      background: `linear-gradient(90deg, ${p?.background ?? PALETTE.blanc} 50%, ${p?.button ?? PALETTE.charbon} 50%)`,
                    }}
                  />
                  {t(`style_${key}`)}
                </button>
              );
            })}
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            {(
              [
                ["backgroundColor", "colorBackground"],
                ["accentColor", "colorButtons"],
                ["primaryColor", "colorHeader"],
              ] as const
            ).map(([k, label]) => (
              <ColorField
                key={k}
                id={`ap-${k}`}
                label={t(label)}
                value={v[k]}
                auto={t("automatic")}
                swatchLabel={t("swatch", { name: t(label) })}
                onChange={(value) => change("colors", { [k]: value })}
              />
            ))}
          </div>
          {suggested.length ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm">{t("suggested")}</span>
              {suggested.map((c, i) => (
                <button
                  key={c}
                  type="button"
                  onClick={() =>
                    change(
                      "colors",
                      i === 0 ? { primaryColor: c } : { accentColor: c },
                    )
                  }
                  className="evoly-corner inline-flex min-h-8 items-center gap-2 rounded-full bg-surface px-3 text-[0.8125rem] font-medium tabular-nums ring-1 ring-line-strong ring-inset hover:ring-ink-mute"
                >
                  <span
                    aria-hidden="true"
                    className="size-4 rounded-full ring-1 ring-line"
                    style={{ background: c }}
                  />
                  {i === 0 ? t("colorHeader") : t("colorButtons")} {c}
                </button>
              ))}
            </div>
          ) : null}
          <p className="text-sm text-ink-muted">{t("colorsHint")}</p>
        </Sec>

        <Sec
          id="ap-shapes"
          title={t("shapesTitle")}
          text={t("shapesText")}
          status={status("shapes")}
        >
          <div
            role="radiogroup"
            aria-label={t("shapesTitle")}
            className={cn(segClass, "flex-wrap justify-self-start")}
          >
            {[
              ...SHAPES,
              ...(v.radius === "extra" ? (["extra"] as const) : []),
            ].map((key) => {
              // « Arrondi » : la forme d'Evoly ; l'ancien « Arrondi » (round) et, pour un événement, la valeur qui la
              // choisit malgré une autre forme de la marque (evoly)
              const current =
                v.radius === "round" || v.radius === EVOLY_SHAPE
                  ? ""
                  : v.radius;
              return (
                <label key={key || "round"} className={segItemClass}>
                  <input
                    type="radio"
                    name="ap-shape-choice"
                    className="sr-only"
                    checked={current === key}
                    onChange={() =>
                      change("shapes", {
                        // l'ancien « Arrondi » garde son rendu tant qu'on ne choisit pas une autre forme
                        radius:
                          key !== ""
                            ? key
                            : v.radius === "round"
                              ? "round"
                              : event
                                ? EVOLY_SHAPE
                                : "",
                      })
                    }
                  />
                  {t(`shape_${key || "round"}`)}
                </label>
              );
            })}
          </div>
        </Sec>

        <Sec
          id="ap-sections"
          title={t("sectionsTitle")}
          text={t("sectionsText")}
          status={status("sections")}
        >
          <SectionList
            sections={sections}
            detail={(key) =>
              key === "photos"
                ? t("detail_photos", {
                    count: s.images?.galleryImageUrls.length ?? preview.photos,
                  })
                : key === "faq"
                  ? t("detail_faq", { count: preview.faq })
                  : t(`detail_${key}`)
            }
            name={(key) => t(`section_${key}`)}
            labels={{
              up: (n) => t("moveUp", { name: n }),
              down: (n) => t("moveDown", { name: n }),
              show: (n) => t("show", { name: n }),
            }}
            onChange={(list) => change("sections", { pageSections: list })}
          />
        </Sec>

        <Sec
          id="ap-button"
          title={t("buttonTitle")}
          text={t("buttonText")}
          status={status("button")}
        >
          <ButtonLabelField
            value={v.buttonLabel}
            label={t("buttonLabel")}
            placeholder={t("buttonPlaceholder")}
            help={t("buttonHelp", { max: MAX_BUTTON_LABEL })}
            counter={(n) => t("buttonCount", { n, max: MAX_BUTTON_LABEL })}
            onChange={(value) => change("button", { buttonLabel: value })}
          />
        </Sec>
        {uploadError ? (
          <p role="alert" className="pb-4 text-sm text-danger">
            {uploadError}
          </p>
        ) : null}
      </fieldset>

      <aside
        aria-label={t("previewLabel")}
        className="order-first mb-6 grid content-start justify-items-center gap-3 lg:sticky lg:top-6 lg:order-none lg:mb-0 lg:justify-items-start lg:self-start"
      >
        {/* ce que montre l'aperçu (maquette, « Aperçu ») : au-dessus sur ordinateur ; au téléphone, sous l'aperçu, en
            parts égales de sa largeur. Il ne part pas avec les réglages (sans formulaire). */}
        <div
          role="radiogroup"
          aria-label={t("previewLabel")}
          className={cn(
            segClass,
            "order-1 max-lg:grid max-lg:w-full max-lg:auto-cols-[minmax(0,1fr)] max-lg:grid-flow-col lg:order-none",
          )}
        >
          {(["page", "email", "ticket", "wallet"] as const).map((key) => (
            <label
              key={key}
              className={cn(
                segItemClass,
                "max-lg:min-h-9 max-lg:justify-center max-lg:px-1",
              )}
            >
              <input
                type="radio"
                name="ap-preview-view"
                form="ap-preview-only"
                className="sr-only"
                checked={view === key}
                onChange={() => setView(key)}
              />
              {t(`view_${key}`)}
            </label>
          ))}
        </div>
        {/* au téléphone, l'aperçu en haut, réduit de moitié et coupé (maquette, « tel-prev ») */}
        <div className="grid h-[17.5rem] w-full items-start justify-items-center overflow-hidden rounded-[var(--r-xl)] bg-surface-sunken pt-4 [corner-shape:var(--corner)] lg:contents">
          {view === "page" ? (
            phone
          ) : (
            <AppearanceMedia kind={view} orgSlug={orgSlug} input={mediaInput} />
          )}
        </div>
        <p className="order-2 max-w-[19.5rem] text-sm text-ink-muted lg:order-none">
          {event && dirty ? t("previewPending") : t("previewLive")}{" "}
          {publicUrl ? (
            <a
              href={publicUrl}
              target="_blank"
              rel="noreferrer"
              className="font-medium text-ink underline underline-offset-[0.28em]"
            >
              {t("openPage")}
            </a>
          ) : null}
        </p>
      </aside>

      {!readOnly && (dirty || state?.ok) ? (
        // au téléphone, juste au-dessus des onglets du bas, ou du bandeau des cookies tant qu'il attend ; tant que rien
        // n'est enregistré, elle y remplace « Aperçu » et « Publier » d'un brouillon (TabBarRow)
        <div
          data-page-bar={dirty ? "" : undefined}
          className="sticky bottom-[var(--bas-libre,var(--onglets,0px))] z-10 col-span-full -mx-5 mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line bg-surface px-5 py-3 shadow-[0_1.5rem_0_var(--surface)] lg:-mx-10 lg:px-10"
        >
          {dirty ? (
            <>
              <p className="flex items-center gap-2 text-sm">
                <span
                  aria-hidden="true"
                  className="size-2 rounded-full bg-warning"
                />
                {t("unsaved")}
              </p>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setS(saved)}
                  disabled={pending}
                >
                  {t("cancel")}
                </Button>
                <Button
                  type="submit"
                  disabled={pending || !hydrated}
                  data-attente={!hydrated || undefined}
                  aria-busy={pending}
                >
                  {pending ? t("saving") : t("save")}
                </Button>
              </div>
            </>
          ) : (
            <p role="status" className="text-sm font-medium text-success">
              {t("saved")}
            </p>
          )}
        </div>
      ) : null}
    </form>
  );
}

/** Une partie de l'éditeur : titre, explication, état (« Comme la marque »), puis ses réglages. */
function Sec({
  id,
  title,
  text,
  status,
  children,
}: {
  id: string;
  title: string;
  text: string;
  status?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="grid scroll-mt-6 gap-4 border-b border-line py-6 first:pt-0 last:border-b-0"
    >
      <div>
        <h2
          id={`${id}-title`}
          className="font-display text-[1.125rem] leading-[1.3] font-medium tracking-[-0.005em]"
        >
          {title}
        </h2>
        <p className="mt-2 text-sm text-ink-muted">{text}</p>
        {status}
      </div>
      <div className="grid max-w-[32rem] min-w-0 gap-4">{children}</div>
    </section>
  );
}

/** Petit schéma de chaque disposition (maquette, « vignette_dispo ») : l'image en gris foncé, le texte en traits. */
function LayoutThumb({ layout }: { layout: PageLayout }) {
  const img = { fill: "currentColor", fillOpacity: 0.38 };
  const line = { fill: "currentColor", fillOpacity: 0.18 };
  const lines = (y: number) => (
    <>
      <rect x="8" y={y} width="40" height="4" rx="2" {...line} />
      <rect x="8" y={y + 8} width="28" height="3" rx="1.5" {...line} />
      <rect x="8" y={y + 16} width="48" height="10" rx="3" {...line} />
    </>
  );
  return (
    <svg
      viewBox="0 0 64 96"
      aria-hidden="true"
      className="h-[4.875rem] w-[3.25rem] overflow-hidden rounded-[var(--r-sm)] bg-surface-sunken text-ink [corner-shape:var(--corner)]"
    >
      {layout === "color" ? (
        <>
          <rect x="0" y="0" width="64" height="34" {...img} />
          <rect x="8" y="20" width="30" height="5" rx="2.5" fill="#fff" />
          {lines(42)}
        </>
      ) : layout === "banner" ? (
        <>
          <rect x="0" y="0" width="64" height="34" {...img} />
          {lines(42)}
        </>
      ) : layout === "poster" ? (
        <>
          <rect x="12" y="6" width="40" height="44" rx="4" {...img} />
          {lines(56)}
        </>
      ) : (
        <>
          <rect x="0" y="0" width="64" height="60" {...img} />
          <rect x="8" y="44" width="40" height="5" rx="2.5" fill="#fff" />
          {lines(66)}
        </>
      )}
    </svg>
  );
}

/** Une couleur : la pastille ouvre le nuancier ; vide, « Automatique » (blanc et encre, selon l'appareil). */
function ColorField({
  id,
  label,
  value,
  auto,
  swatchLabel,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  auto: string;
  swatchLabel: string;
  onChange: (value: string) => void;
}) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  const valid = HEX.test(value);
  return (
    <Field label={label} htmlFor={id}>
      <span className="evoly-field flex h-[var(--field-h)] items-center gap-2.5 rounded-[var(--field-radius)] border-[length:var(--field-border)] border-[var(--field-line)] bg-surface pr-[var(--field-px)] pl-3 text-[length:var(--field-text)] transition-[border-color] duration-[var(--motion-base)] focus-within:border-ink hover:border-ink">
        <span
          className="relative size-5 flex-none overflow-hidden rounded-[var(--r-sm)] shadow-[inset_0_0_0_1px_var(--line-strong)]"
          style={{
            background: valid
              ? value
              : `linear-gradient(135deg, ${PALETTE.blanc} 50%, ${PALETTE.charbon} 50%)`,
          }}
        >
          <input
            type="color"
            aria-label={swatchLabel}
            value={valid ? value.toLowerCase() : PALETTE.charbon}
            onChange={(e) => onChange(e.target.value.toUpperCase())}
            className="absolute inset-0 size-full cursor-pointer opacity-0"
          />
        </span>
        <input
          id={id}
          value={text}
          placeholder={auto}
          maxLength={7}
          spellCheck={false}
          autoComplete="off"
          onChange={(e) => {
            const next = e.target.value.trim();
            setText(next);
            if (next === "" || HEX.test(next)) onChange(next.toUpperCase());
          }}
          className="min-w-0 flex-1 bg-transparent tabular-nums outline-none placeholder:text-ink"
        />
      </span>
    </Field>
  );
}

/** Les sections sous les billets : l'ordre (glisser, ou les flèches) et ce qui se montre. */
function SectionList({
  sections,
  detail,
  name,
  labels,
  onChange,
}: {
  sections: PageSection[];
  detail: (key: PageSection["key"]) => string;
  name: (key: PageSection["key"]) => string;
  labels: {
    up: (name: string) => string;
    down: (name: string) => string;
    show: (name: string) => string;
  };
  onChange: (list: PageSection[]) => void;
}) {
  const [dragged, setDragged] = useState<number | null>(null);
  const move = (from: number, to: number) => {
    if (to < 0 || to >= sections.length || from === to) return;
    const list = [...sections];
    const [item] = list.splice(from, 1);
    list.splice(to, 0, item!);
    onChange(list);
  };
  return (
    <ul className="grid border-t border-line">
      {sections
        .filter((x) => SECTION_KEYS.includes(x.key))
        .map((x, i) => (
          <li
            key={x.key}
            draggable
            onDragStart={() => setDragged(i)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => {
              if (dragged !== null) move(dragged, i);
              setDragged(null);
            }}
            className={cn(
              "flex min-h-16 items-center gap-3 border-b border-line py-2",
              dragged === i && "opacity-50",
            )}
          >
            <span aria-hidden="true" className="cursor-grab text-ink-mute">
              <Picto name="i-drag" className="size-5" />
            </span>
            <span className="grid min-w-0 flex-1">
              <span className="font-medium">{name(x.key)}</span>
              <span className="text-sm text-ink-muted">{detail(x.key)}</span>
            </span>
            <span className="flex">
              {([-1, 1] as const).map((d) => (
                <Button
                  key={d}
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="w-[var(--btn-h-sm)] px-0!"
                  aria-label={
                    d < 0 ? labels.up(name(x.key)) : labels.down(name(x.key))
                  }
                  disabled={d < 0 ? i === 0 : i === sections.length - 1}
                  onClick={() => move(i, i + d)}
                >
                  <Picto
                    name={d < 0 ? "i-up" : "i-dn"}
                    className="size-[1.125rem]"
                  />
                </Button>
              ))}
            </span>
            <input
              type="checkbox"
              role="switch"
              aria-label={labels.show(name(x.key))}
              checked={x.visible}
              onChange={(e) =>
                onChange(
                  sections.map((y) =>
                    y.key === x.key ? { ...y, visible: e.target.checked } : y,
                  ),
                )
              }
            />
          </li>
        ))}
    </ul>
  );
}

/** Le texte du bouton d'achat : 24 signes au plus, le compte à droite. */
function ButtonLabelField({
  value,
  label,
  placeholder,
  help,
  counter,
  onChange,
}: {
  value: string;
  label: string;
  placeholder: string;
  help: string;
  counter: (n: number) => string;
  onChange: (value: string) => void;
}) {
  const id = useId();
  return (
    <div className="grid gap-2">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <Input
        id={id}
        value={value}
        placeholder={placeholder}
        maxLength={MAX_BUTTON_LABEL}
        aria-describedby={`${id}-help`}
        onChange={(e) => onChange(e.target.value)}
      />
      <p
        id={`${id}-help`}
        className="flex justify-between gap-3 text-sm text-ink-muted"
      >
        <span>{help}</span>
        <span className="tabular-nums">{counter(value.length)}</span>
      </p>
    </div>
  );
}

/** Une image de l'événement : sa vignette, puis l'ajouter, la remplacer ou la retirer. */
function ImageLine({
  poster = false,
  title,
  hint,
  url,
  busy,
  addLabel,
  replaceLabel,
  removeLabel,
  uploadingLabel,
  onFile,
  onRemove,
}: {
  poster?: boolean;
  title: string;
  hint: string;
  url: string | null;
  busy: boolean;
  addLabel: string;
  replaceLabel: string;
  removeLabel: string;
  uploadingLabel: string;
  onFile: (file: File | undefined) => void;
  onRemove: () => void;
}) {
  return (
    <div className="flex items-start gap-4">
      <span
        aria-hidden="true"
        className={cn(
          "grid w-20 flex-none place-items-center overflow-hidden rounded-[var(--r-md)] bg-cover bg-center text-ink-soft [corner-shape:var(--corner)]",
          poster ? "h-[6.25rem]" : "h-20",
          !url && "shadow-[inset_0_0_0_1px_var(--line-strong)]",
        )}
        style={
          url ? { backgroundImage: `url(${JSON.stringify(url)})` } : undefined
        }
      >
        {url ? null : <Picto name="i-plus" className="size-6" />}
      </span>
      <div className="grid min-w-0 gap-0.5">
        <p className="font-medium">{title}</p>
        <p className="text-sm text-ink-muted">{hint}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <label
            className={buttonClass(
              "secondary",
              "sm",
              "cursor-pointer focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--focus-ring)]",
            )}
          >
            {busy || url ? null : <Picto name="i-upload" className="size-4" />}
            {busy ? uploadingLabel : url ? replaceLabel : addLabel}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="sr-only"
              onChange={(e) => onFile(e.target.files?.[0])}
            />
          </label>
          {url ? (
            <Button type="button" variant="ghost" size="sm" onClick={onRemove}>
              {removeLabel}
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
