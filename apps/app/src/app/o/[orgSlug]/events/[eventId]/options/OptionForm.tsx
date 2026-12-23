"use client";

import { useTranslations } from "next-intl";
import { useActionState, useState } from "react";
import { FormError, useActionForm, useFieldError } from "@/components/forms";
import { Button } from "@/components/ui/Button";
import { SavedNote, SwitchRow } from "@/components/ui/Controls";
import { DialogFooter } from "@/components/ui/Dialog";
import { Field, Input, Select } from "@/components/ui/Field";
import { useHydrated } from "@/components/useHydrated";
import {
  createOptionAction,
  optionCommandAction,
  updateOptionAction,
} from "../../actions";

export type Initial = {
  id: string;
  name: string;
  description: string;
  price: string;
  stock: string;
  maxPerOrder: string;
  standalone: boolean;
  /** produit de la boutique repris (section 9.35) */
  productId?: string | null;
};

/** Produit de la boutique proposable en option : son nom et son prix de base (« 25 € », « à partir de 25 € »). */
export interface ShopProductChoice {
  id: string;
  name: string;
  price: string;
}

/** Ajout ou modification d'une option (section 9.29), dans une fenêtre : les boutons dans son pied. */
export function OptionForm({
  orgSlug,
  eventId,
  symbol,
  option,
  onDone,
  products = [],
}: {
  orgSlug: string;
  eventId: string;
  symbol: string;
  option?: Initial;
  /** Fermer la fenêtre (« Annuler »). */
  onDone?: () => void;
  /** Produits de la boutique (Pro) : l'option peut en reprendre un, sur le stock partagé (RG-SHOP-13). */
  products?: ShopProductChoice[];
}) {
  const hydrated = useHydrated();
  const t = useTranslations("options");
  const tc = useTranslations("common");
  const action = option
    ? updateOptionAction.bind(null, orgSlug, eventId, option.id)
    : createOptionAction.bind(null, orgSlug, eventId);
  const { state, pending, formProps } = useActionForm(action, null);
  const error = useFieldError(state);
  const p = option ? `option-${option.id}` : "option-new";
  const formId = `${p}-form`;
  const [productId, setProductId] = useState(option?.productId ?? "");
  const product = products.find((x) => x.id === productId) ?? null;
  return (
    <form id={formId} {...formProps} className="grid gap-4" noValidate>
      <FormError state={state} />
      {products.length || option?.productId ? (
        <Field
          label={t("productLabel")}
          htmlFor={`${p}-product`}
          hint={product ? t("productHint") : undefined}
        >
          <Select
            id={`${p}-product`}
            name="productId"
            value={productId}
            onChange={(e) => setProductId(e.target.value)}
          >
            <option value="">{t("productNone")}</option>
            {products.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name} · {x.price}
              </option>
            ))}
          </Select>
        </Field>
      ) : null}
      {product ? null : (
        <div className="grid gap-4 sm:grid-cols-2 sm:gap-x-6">
          <Field label={t("name")} htmlFor={`${p}-name`} error={error("name")}>
            <Input
              id={`${p}-name`}
              name="name"
              maxLength={80}
              defaultValue={option?.name}
              placeholder={t("namePlaceholder")}
              required
            />
          </Field>
          <Field
            label={`${t("price")} (${symbol})`}
            htmlFor={`${p}-price`}
            error={error("price")}
          >
            <Input
              id={`${p}-price`}
              name="price"
              inputMode="decimal"
              defaultValue={option?.price}
              required
            />
          </Field>
          <Field
            label={t("stock")}
            htmlFor={`${p}-stock`}
            hint={t("stockHint")}
            error={error("stock")}
          >
            <Input
              id={`${p}-stock`}
              name="stock"
              inputMode="numeric"
              defaultValue={option?.stock}
            />
          </Field>
          <Field
            label={t("maxPerOrder")}
            htmlFor={`${p}-max`}
            error={error("maxPerOrder")}
          >
            <Input
              id={`${p}-max`}
              name="maxPerOrder"
              inputMode="numeric"
              defaultValue={option?.maxPerOrder ?? "10"}
            />
          </Field>
        </div>
      )}
      {product ? (
        <Field
          label={t("maxPerOrder")}
          htmlFor={`${p}-max`}
          error={error("maxPerOrder")}
        >
          <Input
            id={`${p}-max`}
            name="maxPerOrder"
            inputMode="numeric"
            defaultValue={option?.maxPerOrder ?? "10"}
          />
        </Field>
      ) : (
        <Field
          label={t("description")}
          htmlFor={`${p}-desc`}
          error={error("description")}
        >
          <Input
            id={`${p}-desc`}
            name="description"
            maxLength={300}
            defaultValue={option?.description}
          />
        </Field>
      )}
      <SwitchRow
        name="standalone"
        defaultChecked={option?.standalone ?? false}
        label={t("standalone")}
        hint={t("standaloneHint")}
      />
      {/* refonte A3 (maquette « Nouveau tarif ») : les boutons dans le pied de la fenêtre */}
      <DialogFooter>
        {state?.ok ? (
          <span className="mr-auto">
            <SavedNote id={`${p}-saved`}>{t("saved")}</SavedNote>
          </span>
        ) : null}
        {onDone ? (
          <Button type="button" variant="secondary" onClick={onDone}>
            {tc("cancel")}
          </Button>
        ) : null}
        <Button
          type="submit"
          form={formId}
          variant="primary"
          disabled={pending || !hydrated}
          data-attente={!hydrated || undefined}
          aria-busy={pending}
        >
          {option ? t("save") : t("add")}
        </Button>
      </DialogFooter>
    </form>
  );
}

/** Retirer une option de la vente, ou l'y remettre. */
export function OptionCommand({
  orgSlug,
  eventId,
  optionId,
  command,
  label,
}: {
  orgSlug: string;
  eventId: string;
  optionId: string;
  command: "activate" | "deactivate";
  label: string;
}) {
  const hydrated = useHydrated();
  const [, action, pending] = useActionState(
    optionCommandAction.bind(null, orgSlug, eventId, optionId, command),
    null,
  );
  return (
    <form action={action} className="contents">
      <Button
        type="submit"
        size="sm"
        variant="secondary"
        disabled={pending || !hydrated}
        data-attente={!hydrated || undefined}
      >
        {label}
      </Button>
    </form>
  );
}
