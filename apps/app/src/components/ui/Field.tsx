import {
  Children,
  cloneElement,
  Fragment,
  isValidElement,
  type InputHTMLAttributes,
  type ReactElement,
  type ReactNode,
  type Ref,
  type SelectHTMLAttributes,
} from "react";
import { cn } from "./cn";
import { CheckIcon } from "./icons";
import { FIELD_ICON_CLASS, FieldIcon, type FieldIconName } from "./fieldIcons";

// refonte A3 (maquettes UIUX/, « .inp ») : dans l'espace organisateur, 40 px, arrondi 8 px, 12 px de marge, 14 px.
// Au focus, au clavier comme au clic (Chrome montre :focus-visible sur un champ texte cliqué) : la bordure passe à
// 2 px, à l'encre, en rouge en erreur, sans anneau décalé (décision du porteur : jamais de contour noir au clic) ;
// le contour transparent reste pour le mode à contraste forcé. En lecture seule (maquette, « input[readonly] ») : la
// valeur reste en encre sur blanc, sous le filet clair des cartes, qui ne fonce pas au survol ; au focus, la bordure
// de 2 px comme les autres. Désactivé : aplat gris, texte pâle, sans filet. (Un attribut, pas « :read-only », qui
// prendrait aussi les listes.)
const look =
  "evoly-field w-full rounded-[var(--field-radius)] bg-surface px-[var(--field-px)] text-[length:var(--field-text)] text-ink placeholder:text-[var(--placeholder)] " +
  "border-[length:var(--field-border)] border-[var(--field-line)] transition-[border-color] duration-[var(--motion-base)] hover:border-ink focus:border-ink focus:shadow-[inset_0_0_0_1px_var(--color-ink)] focus-visible:outline-hidden " +
  "aria-[invalid=true]:border-danger aria-[invalid=true]:focus:shadow-[inset_0_0_0_1px_var(--color-danger)] [&[readonly]:not(:focus)]:border-line disabled:cursor-not-allowed disabled:border-transparent disabled:bg-surface-sunken disabled:text-ink-mute";
const control = `block h-[var(--field-h)] ${look}`;
/** Style commun des champs, repris par les listes sur mesure (choix des polices). */
export const FIELD_CONTROL_CLASS = control;
/** Zone de texte, du même dessin que les champs : hauteur libre, 10 px de marge en haut et en bas. */
export const TEXTAREA_CLASS = `block py-2.5 leading-[1.45] ${look}`;

export function Field({
  label,
  htmlFor,
  hint,
  error,
  required,
  done,
  optional,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: ReactNode;
  error?: string | null;
  /** Champ obligatoire : astérisque rose (le champ porte aussi l'attribut required, lu par les lecteurs d'écran). */
  required?: boolean;
  /** Champ obligatoire rempli : coche verte. */
  done?: boolean;
  /** Mention à droite du libellé d'un champ facultatif (« facultatif »). */
  optional?: string;
  children: ReactNode;
}) {
  // un seul champ : marqué invalide en cas d'erreur et relié à son message d'erreur ou à son aide, pour les lecteurs d'écran
  // et pour la bordure rouge (sauf si l'écran l'a déjà précisé) ; plusieurs éléments : laissés tels quels
  const describedBy = error
    ? `${htmlFor}-error`
    : hint
      ? `${htmlFor}-hint`
      : undefined;
  const only =
    Children.count(children) === 1 &&
    isValidElement(children) &&
    children.type !== Fragment
      ? (children as ReactElement<Record<string, unknown>>)
      : null;
  const control = only
    ? cloneElement(only, {
        ...(error &&
        only.props["aria-invalid"] === undefined &&
        only.props.invalid === undefined
          ? { "aria-invalid": true }
          : {}),
        ...(describedBy
          ? {
              "aria-describedby": [only.props["aria-describedby"], describedBy]
                .filter(Boolean)
                .join(" "),
            }
          : {}),
      })
    : children;
  return (
    // nouvelle charte (« .field ») : 8 px entre le libellé et le champ
    <div className="grid content-start gap-2">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={htmlFor}
          className="font-[family-name:var(--label-family)] text-[length:var(--label-size)] [font-weight:var(--label-weight)] text-ink"
        >
          {label}
          {required ? (
            <span aria-hidden="true" className="ml-1 text-[var(--required)]">
              *
            </span>
          ) : null}
        </label>
        {optional ? (
          <span className="text-[0.875rem] leading-[1.45] text-ink-soft">
            {optional}
          </span>
        ) : null}
        {done ? (
          <CheckIcon
            className="size-4 shrink-0 text-success"
            strokeWidth={2.6}
          />
        ) : null}
      </div>
      {control}
      {error ? (
        <p
          id={`${htmlFor}-error`}
          role="alert"
          className="-mt-px text-[length:var(--hint-size)] text-danger"
        >
          {error}
        </p>
      ) : hint ? (
        <p
          id={`${htmlFor}-hint`}
          className="-mt-px text-[length:var(--hint-size)] text-ink-muted"
        >
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function Input({
  className,
  invalid,
  icon,
  suffix,
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & {
  invalid?: boolean;
  ref?: Ref<HTMLInputElement>;
  icon?: FieldIconName;
  /** Unité dans le champ, à droite (« € » d'un prix, maquette « .affix ») : en gris, 16 px du bord. */
  suffix?: string;
}) {
  if (suffix)
    return (
      <div className="relative">
        <input
          className={cn(control, "pr-10", className)}
          aria-invalid={invalid || undefined}
          {...rest}
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-[length:var(--field-text)] text-ink-soft"
        >
          {suffix}
        </span>
      </div>
    );
  if (!icon)
    return (
      <input
        className={cn(control, className)}
        aria-invalid={invalid || undefined}
        {...rest}
      />
    );
  // icône à gauche ; dates : le calendrier du navigateur couvre tout le champ (globals.css, .has-icon)
  return (
    <div className="relative">
      <FieldIcon
        name={icon}
        className={cn(FIELD_ICON_CLASS, "top-1/2 -translate-y-1/2")}
      />
      <input
        className={cn(
          control,
          "has-icon with-field-icon relative pl-10",
          className,
        )}
        aria-invalid={invalid || undefined}
        {...rest}
      />
    </div>
  );
}

export function Select({
  className,
  children,
  icon,
  ...rest
}: SelectHTMLAttributes<HTMLSelectElement> & { icon?: FieldIconName }) {
  const select = (
    <select
      className={cn(
        control,
        "appearance-none bg-[length:12px] bg-[right_14px_center] bg-no-repeat pr-10",
        icon && "with-field-icon pl-10",
        className,
      )}
      {...rest}
    >
      {children}
    </select>
  );
  if (!icon) return select;
  return (
    <div className="relative">
      <FieldIcon
        name={icon}
        className={cn(FIELD_ICON_CLASS, "top-1/2 -translate-y-1/2")}
      />
      {select}
    </div>
  );
}
