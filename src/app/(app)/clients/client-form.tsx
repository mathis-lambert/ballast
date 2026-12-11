"use client";

import { countryOptions } from "@/i18n/format";
import { languageOptions, taxRegimeLabel } from "@/i18n/domain/invoice";
import { ActionBar } from "@/components/app/actions/action-bar";
import { useState } from "react";
import { CURRENCIES, EU_COUNTRIES } from "@/core/countries";
import { REGIME_RULES, suggestRegime, TAX_REGIMES, type TaxRegime } from "@/core/tax/regimes";
import type { ActionResult } from "@/server/actions";
import { FormSection } from "@/components/app/layout/section";
import { ActionForm, SubmitButton } from "@/components/form/action-form";
import { SelectField, TextAreaField, TextField, CheckboxField } from "@/components/form/fields";
import { Alert } from "@/components/ui/alert";
import { useI18n } from "@/i18n/client";

export interface ClientFormValues {
  legalName: string;
  displayName: string | null;
  addressLine1: string;
  addressLine2: string | null;
  postalCode: string;
  city: string;
  region: string | null;
  country: string;
  registrationNumber: string | null;
  vatNumber: string | null;
  billingEmail: string | null;
  ccEmails: string[];
  currency: string;
  hourlyRate: string | null;
  defaultDescription: string | null;
  paymentTermsDays: number;
  timesheetAnnex?: boolean;
  language: "en" | "fr";
  taxRegime: TaxRegime;
  vatRate: string;
  emailSubjectTemplate: string | null;
  emailBodyTemplate: string | null;
  notes: string | null;
  website: string | null;
}

/**
 * A new client asks for what invoicing needs; an existing one is edited a tab at a time: its
 * identity (info), or how it is billed (billing).
 */
export type ClientFormPart = "new" | "info" | "billing";

export function ClientForm({
  action,
  initial,
  sellerVatFranchise,
  submitLabel,
  part,
}: {
  action: (form: FormData) => Promise<ActionResult<unknown>>;
  initial?: Partial<ClientFormValues>;
  sellerVatFranchise: boolean;
  submitLabel: string;
  part: ClientFormPart;
}) {
  const { t, intl } = useI18n();
  const countries = countryOptions(intl);
  const [country, setCountry] = useState(initial?.country ?? "FR");
  const [vat, setVat] = useState(initial?.vatNumber ?? "");
  const [regime, setRegime] = useState<TaxRegime>(initial?.taxRegime ?? suggestRegime({ sellerVatFranchise, customerCountry: "FR" }));
  const [touchedRegime, setTouchedRegime] = useState(Boolean(initial?.taxRegime));
  const suggested = suggestRegime({ sellerVatFranchise, customerCountry: country, customerVatNumber: vat });
  const effective = touchedRegime ? regime : suggested;

  return (
    <ActionForm action={action} success={t("clients-saved")} className="flex flex-col">
      {part !== "billing" && (
      <FormSection title={t("clients-section-company")}>
        <div className="grid grid-cols-1 gap-4 @xl:grid-cols-2">
          <TextField name="legalName" label={t("clients-field-legal-name")} defaultValue={initial?.legalName} required />
          <TextField name="displayName" label={t("clients-field-display-name")} defaultValue={initial?.displayName ?? ""} />
          <TextField
            name="website"
            label={t("clients-field-website")}
            defaultValue={initial?.website ?? ""}
            placeholder="acme.com"
            inputMode="url"
            hint={t("clients-field-website-hint")}
            className="@xl:col-span-2"
          />
          <TextField name="addressLine1" label={t("clients-field-address")} defaultValue={initial?.addressLine1} required className="@xl:col-span-2" />
          <TextField name="addressLine2" label={t("clients-field-address-2")} defaultValue={initial?.addressLine2 ?? ""} className="@xl:col-span-2" />
          <TextField name="postalCode" label={t("clients-field-postal-code")} defaultValue={initial?.postalCode} required />
          <TextField name="city" label={t("clients-field-city")} defaultValue={initial?.city} required />
          <TextField name="region" label={t("clients-field-region")} defaultValue={initial?.region ?? ""} />
          <SelectField name="country" label={t("clients-field-country")} value={country} onValueChange={setCountry} options={countries} />
          <TextField name="registrationNumber" label={t("clients-field-registration")} defaultValue={initial?.registrationNumber ?? ""} hint={t("clients-field-registration-hint")} />
          <TextField
            name="vatNumber"
            label={t("clients-vat-number")}
            value={vat}
            onChange={(e) => setVat(e.target.value)}
            placeholder={EU_COUNTRIES.has(country) ? `${country === "GR" ? "EL" : country}…` : ""}
            hint={EU_COUNTRIES.has(country) && country !== "FR" ? t("clients-field-vat-hint") : undefined}
          />
        </div>
      </FormSection>
      )}

      {part !== "info" && (
      <FormSection title={t("clients-section-billing")}>
        <div className="grid grid-cols-1 gap-4 @xl:grid-cols-2">
          <TextField name="billingEmail" type="email" label={t("clients-field-billing-email")} defaultValue={initial?.billingEmail ?? ""} />
          <TextField name="ccEmails" label={t("clients-field-cc")} defaultValue={initial?.ccEmails?.join(", ") ?? ""} hint={t("clients-field-cc-hint")} />
          <SelectField name="currency" label={t("clients-field-currency")} defaultValue={initial?.currency ?? "EUR"} options={CURRENCIES.map((c) => ({ value: c, label: c }))} />
          <TextField name="hourlyRate" label={t("clients-field-hourly-rate")} defaultValue={initial?.hourlyRate ?? ""} inputMode="decimal" className="num" />
          <TextField name="paymentTermsDays" type="number" min={0} max={365} label={t("clients-field-terms")} defaultValue={initial?.paymentTermsDays ?? 30} />
          <SelectField name="language" label={t("clients-field-language")} defaultValue={initial?.language ?? "en"} options={languageOptions(t)} />
          {part === "billing" && (
            <>
              <TextField name="defaultDescription" label={t("clients-field-description")} defaultValue={initial?.defaultDescription ?? ""} placeholder={t("clients-field-description-placeholder")} className="@xl:col-span-2" />
              <input type="hidden" name="timesheetAnnexField" value="1" />
              <CheckboxField name="timesheetAnnex" label={t("clients-field-timesheet")} hint={t("clients-field-timesheet-hint")} defaultChecked={initial?.timesheetAnnex ?? false} className="@xl:col-span-2" />
            </>
          )}
        </div>
      </FormSection>
      )}

      {part !== "info" && (
      <FormSection title={t("clients-section-vat")}>
        <div className="grid grid-cols-1 gap-4 @xl:grid-cols-2">
          <SelectField
            name="taxRegime"
            label={t("clients-field-regime")}
            value={effective}
            onValueChange={(v) => {
              setTouchedRegime(true);
              setRegime(v as TaxRegime);
            }}
            options={TAX_REGIMES.map((r) => ({ value: r, label: taxRegimeLabel(t, r) }))}
          />
          {REGIME_RULES[effective].chargesVat ? (
            <TextField name="vatRate" label={t("clients-field-vat-rate")} defaultValue={initial?.vatRate ?? "20"} inputMode="decimal" />
          ) : (
            <input type="hidden" name="vatRate" value="0" />
          )}
        </div>
        {touchedRegime && effective !== suggested && (
          <Alert variant="warn">
            {t("clients-regime-suggested", { regime: taxRegimeLabel(t, suggested) })}
          </Alert>
        )}
      </FormSection>
      )}

      {part === "billing" && (
        <FormSection title={t("clients-section-email")} description={t("clients-section-email-description")}>
          <div className="grid grid-cols-1 gap-4">
            <TextField name="emailSubjectTemplate" label={t("clients-field-email-subject")} defaultValue={initial?.emailSubjectTemplate ?? ""} />
            <TextAreaField name="emailBodyTemplate" label={t("clients-field-email-body")} defaultValue={initial?.emailBodyTemplate ?? ""} rows={6} />
          </div>
        </FormSection>
      )}

      {part === "info" && (
        <FormSection title={t("clients-notes")}>
          <TextAreaField name="notes" label={t("clients-field-notes")} defaultValue={initial?.notes ?? ""} hint={t("clients-field-notes-hint")} />
        </FormSection>
      )}

      <ActionBar>
        <SubmitButton>{submitLabel}</SubmitButton>
      </ActionBar>
    </ActionForm>
  );
}
