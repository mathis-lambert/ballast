import type { Metadata } from "next";
import { languageLabel, languageOptions, taxRegimeLabel } from "@/i18n/domain/invoice";
import { ActionBar } from "@/components/app/actions/action-bar";
import Link from "next/link";
import { BRAND } from "@/core/brand";
import { TextLink } from "@/components/app/navigation/text-link";
import { SideNav } from "@/components/app/navigation/tab-nav";
import {
  Bot,
  Building2,
  ChevronRight,
  Hash,
  KeyRound,
  Landmark,
  Mail,
  Monitor,
  Palette,
  Plug,
  Scale,
  Shield,
  Smartphone,
  Sparkles,
  Terminal,
  type LucideIcon,
} from "lucide-react";
import { formatMoney } from "@/core/money";
import type { EmailTemplateDoc } from "@/core/document/email";
import { latestIssuedInvoice } from "@/server/services/invoicing/invoices";
import { ACTIVITY_KINDS, TAX_STATUSES } from "@/core/compliance/thresholds";
import { countryOptions } from "@/i18n/format";
import { TAX_REGIMES } from "@/core/tax/regimes";
import { getI18n } from "@/i18n/server";
import type { Translate } from "@/i18n/translate";
import { activityKindLabel, contributionLabel, taxStatusLabel } from "@/i18n/domain/thresholds";
import { scopeLabel } from "@/i18n/domain/access";
import { formatNumber, periodKey } from "@/core/invoice/numbering";
import { formatInstantDate, todayIn } from "@/core/dates";
import { currentSessionId, requireUser } from "@/server/auth/session";
import { db } from "@/server/db/client";
import { activityLog, listApiTokens, listSessions } from "@/server/services/workspace/security";
import { Expandable } from "@/components/app/data/expandable";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from "@/components/ui/input-group";
import { ActivityList } from "./activity-list";
import { connectedClients } from "@/server/auth/oauth";
import { assistantConfig } from "@/server/agent/assistant";
import { env } from "@/server/env";
import { headers } from "next/headers";
import { getBusinessProfile, getPreferences, listSeries } from "@/server/services/workspace/settings";
import {
  changePasswordAction,
  saveBusinessSectionAction,
  saveContributionRatesAction,
  saveDeclarationsAction,
  saveEmailTemplateAction,
  saveMentionsAction,
  savePreferencesAction,
  saveSeriesAction,
} from "./actions";
import { CopyIconButton } from "@/components/app/actions/copy";
import { AccentColorField, AppDisconnect, EmailTemplateEditor, LogoForm, SessionRevoke, SignOutOthers, TokenCreator, TokenRevoke } from "./client";
import { DescriptionList } from "@/components/app/data/description-list";
import { IconTile } from "@/components/app/identity/icon-tile";
import { ListEmpty } from "@/components/app/data/list-empty";
import { PageHeader } from "@/components/app/layout/page-header";
import { FormSection } from "@/components/app/layout/section";
import { boxClass } from "@/components/app/layout/styles";
import { ActionForm, SubmitButton } from "@/components/form/action-form";
import { CheckboxField, SelectField, TextAreaField, TextField } from "@/components/form/fields";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("settings-title") };
}

function settingsGroups(t: Translate): { label: string; tabs: { id: string; label: string; icon: LucideIcon; description: string }[] }[] {
  return [
    {
      label: t("settings-group-business"),
      tabs: [
        { id: "business", label: t("settings-tab-business"), icon: Building2, description: t("settings-tab-business-description") },
        { id: "tax", label: t("settings-tab-tax"), icon: Landmark, description: t("settings-tab-tax-description") },
      ],
    },
    {
      label: t("settings-group-invoices"),
      tabs: [
        { id: "invoicing", label: t("settings-tab-invoicing"), icon: Hash, description: t("settings-tab-invoicing-description") },
        { id: "appearance", label: t("settings-tab-appearance"), icon: Palette, description: t("settings-tab-appearance-description") },
        { id: "legal", label: t("settings-tab-legal"), icon: Scale, description: t("settings-tab-legal-description") },
        { id: "email", label: t("settings-tab-email"), icon: Mail, description: t("settings-tab-email-description") },
      ],
    },
    {
      label: t("settings-group-workspace"),
      tabs: [
        { id: "agents", label: t("settings-tab-agents"), icon: Bot, description: t("settings-tab-agents-description") },
        { id: "security", label: t("settings-tab-security"), icon: Shield, description: t("settings-tab-security-description") },
      ],
    },
  ];
}
type TabId = "business" | "tax" | "invoicing" | "appearance" | "legal" | "email" | "agents" | "security";


/** Labels of the default legal mentions (src/core/tax/regimes.ts), by id; others keep their stored label. */
function mentionLabel(t: Translate, id: string, fallback: string): string {
  const labels: Record<string, string> = {
    "vat-franchise": t("settings-mention-vat-franchise"),
    "reverse-charge": t("settings-mention-reverse-charge"),
    "out-of-scope": t("settings-mention-out-of-scope"),
    "late-penalties": t("settings-mention-late-penalties"),
    "recovery-fee": t("settings-mention-recovery-fee"),
    "no-discount": t("settings-mention-no-discount"),
    "operation-category": t("settings-mention-operation-category"),
  };
  return labels[id] ?? fallback;
}


export default async function SettingsPage({ searchParams }: PageProps<"/settings">) {
  await requireUser();
  const { t } = await getI18n();
  const params = await searchParams;
  const GROUPS = settingsGroups(t);
  const TABS = GROUPS.flatMap((g) => g.tabs);
  const requested = typeof params.tab === "string" ? params.tab : "business";
  const current = TABS.find((t) => t.id === requested) ?? TABS[0]!;
  const tab = current.id as TabId;
  const welcome = params.welcome === "1";
  const Icon = current.icon;

  return (
    <>
      <PageHeader title={t("settings-title")} />
      <div className="flex flex-col gap-6 @3xl:flex-row @3xl:items-start @3xl:gap-10">
        <SideNav
          label={t("settings-sections")}
          groups={GROUPS.map((g) => ({ label: g.label, items: g.tabs.map((t) => ({ href: `/settings?tab=${t.id}`, label: t.label, icon: t.icon, active: t.id === tab })) }))}
        />

        <div className="@container min-w-0 max-w-[880px] flex-1">
          <header className="flex items-start gap-3 pb-6">
            <IconTile icon={Icon} size="lg" />
            <div>
              <h2 className="text-[16px] font-semibold tracking-[-0.01em]">{current.label}</h2>
              <p className="text-control text-muted-foreground">{current.description}</p>
            </div>
          </header>
          {welcome && tab === "business" && (
            <Alert className="mb-8" variant="info">
              <AlertTitle>{t("settings-welcome-title")}</AlertTitle>
              <AlertDescription>
                {t("settings-welcome-description")}
              </AlertDescription>
            </Alert>
          )}
          {tab === "business" && <BusinessTab />}
          {tab === "tax" && <TaxTab />}
          {tab === "invoicing" && <InvoicingTab />}
          {tab === "appearance" && <AppearanceTab />}
          {tab === "legal" && <LegalTab />}
          {tab === "email" && <EmailTab />}
          {tab === "agents" && <AgentsTab />}
          {tab === "security" && <SecurityTab />}
        </div>
      </div>
    </>
  );
}


function Grid({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-1 gap-4 @xl:grid-cols-2">{children}</div>;
}

async function BusinessTab() {
  const [p, { t, intl }] = await Promise.all([getBusinessProfile(db()), getI18n()]);
  const missing = p
    ? [!p.siren && t("settings-missing-siren"), !p.vatNumber && t("settings-missing-vat-number"), !p.iban && t("settings-missing-iban"), !p.bic && t("settings-missing-bic"), !p.email && t("settings-missing-email")].filter((x): x is string => Boolean(x))
    : [];
  return (
    <ActionForm action={saveBusinessSectionAction.bind(null, "profile")} success={t("settings-profile-saved")} className="flex flex-col">
      {missing.length > 0 && (
        <Alert className="mb-6" variant="warn">{t("settings-missing", { fields: new Intl.ListFormat(intl, { style: "short", type: "unit" }).format(missing) })}</Alert>
      )}
      <FormSection title={t("settings-identity")} description={t("settings-identity-description")}>
        <Grid>
          <TextField name="legalName" label={t("settings-legal-name")} defaultValue={p?.legalName} required placeholder={t("settings-legal-name.placeholder")} />
          <TextField name="legalStatus" label={t("settings-legal-status")} defaultValue={p?.legalStatus ?? "EI"} hint={t("settings-legal-status.hint")} />
          <TextField name="tradeName" label={t("settings-trade-name")} defaultValue={p?.tradeName ?? ""} hint={t("settings-trade-name.hint")} />
          <TextField name="activity" label={t("settings-activity")} defaultValue={p?.activity ?? ""} placeholder={t("settings-activity.placeholder")} />
          <TextField name="siren" label={t("settings-siren")} defaultValue={p?.siren ?? ""} inputMode="numeric" />
          <TextField name="siret" label={t("settings-siret")} defaultValue={p?.siret ?? ""} inputMode="numeric" />
          <TextField name="ape" label={t("settings-ape")} defaultValue={p?.ape ?? ""} />
          <TextField name="vatNumber" label={t("settings-vat-number")} defaultValue={p?.vatNumber ?? ""} hint={t("settings-vat-number.hint")} />
          <TextField name="activityStartDate" type="date" label={t("settings-activity-start")} defaultValue={p?.activityStartDate ?? ""} hint={t("settings-activity-start.hint")} />
        </Grid>
      </FormSection>

      <FormSection title={t("settings-address-contact")}>
        <Grid>
          <TextField name="addressLine1" label={t("settings-address")} defaultValue={p?.addressLine1} required className="@xl:col-span-2" />
          <TextField name="addressLine2" label={t("settings-address-line2")} defaultValue={p?.addressLine2 ?? ""} className="@xl:col-span-2" />
          <TextField name="postalCode" label={t("settings-postal-code")} defaultValue={p?.postalCode} required />
          <TextField name="city" label={t("settings-city")} defaultValue={p?.city} required />
          <SelectField name="country" label={t("settings-country")} defaultValue={p?.country ?? "FR"} options={countryOptions(intl)} />
          <TextField name="email" type="email" label={t("settings-email")} defaultValue={p?.email ?? ""} />
          <TextField name="phone" label={t("settings-phone")} defaultValue={p?.phone ?? ""} />
          <TextField name="website" label={t("settings-website")} defaultValue={p?.website ?? ""} />
        </Grid>
      </FormSection>

      <FormSection title={t("settings-bank")} description={t("settings-bank-description")}>
        <Grid>
          <TextField name="bankBeneficiary" label={t("settings-beneficiary")} defaultValue={p?.bankBeneficiary ?? ""} />
          <TextField name="bankName" label={t("settings-bank-name")} defaultValue={p?.bankName ?? ""} placeholder={t("settings-bank-name.placeholder")} />
          <TextField name="iban" label={t("settings-iban")} defaultValue={p?.iban ?? ""} className="num" autoComplete="off" />
          <TextField name="bic" label={t("settings-bic")} defaultValue={p?.bic ?? ""} autoComplete="off" />
        </Grid>
      </FormSection>

      <ActionBar>
        <SubmitButton>{t("settings-save-profile")}</SubmitButton>
      </ActionBar>
    </ActionForm>
  );
}

async function TaxTab() {
  const [p, prefs, { t }] = await Promise.all([getBusinessProfile(db()), getPreferences(db()), getI18n()]);
  const micro = p?.taxStatus !== "real";
  return (
    <div className="flex flex-col">
      {!p && (
        <Alert className="mb-6" variant="warn">{t("settings-profile-first")}</Alert>
      )}
      <FormSection
        title={t("settings-regime")}
        description={
          <>
            {t("settings-regime-before-link")}{" "}
            <TextLink href="/revenue" variant="brand" className="inline">
              {t("settings-regime-link")}
            </TextLink>{" "}
            {t("settings-regime-after-link")}
          </>
        }
      >
        <ActionForm action={saveBusinessSectionAction.bind(null, "tax")} success={t("settings-tax-saved")} className="flex flex-col gap-4">
          <Grid>
            <SelectField name="taxStatus" label={t("settings-tax-status")} defaultValue={p?.taxStatus ?? "micro"} options={TAX_STATUSES.map((v) => ({ value: v, label: taxStatusLabel(t, v) }))} />
            <SelectField name="activityKind" label={t("settings-activity-kind")} defaultValue={p?.activityKind ?? "services_bnc"} options={ACTIVITY_KINDS.map((v) => ({ value: v, label: activityKindLabel(t, v) }))} />
          </Grid>
          <CheckboxField name="vatFranchise" defaultChecked={p?.vatFranchise ?? true} label={t("settings-vat-franchise")} hint={t("settings-vat-franchise.hint")} />
          <CheckboxField name="versementLiberatoire" defaultChecked={p?.versementLiberatoire ?? false} label={t("settings-versement-liberatoire")} hint={t("settings-versement-liberatoire.hint")} />
          <div>
            <SubmitButton variant="secondary">{t("settings-save-regime")}</SubmitButton>
          </div>
        </ActionForm>
      </FormSection>

      <FormSection title={t("settings-declarations")} description={t("settings-declarations-description")}>
        <ActionForm action={saveDeclarationsAction} success={t("settings-declarations-saved")} className="flex flex-col gap-4">
          {micro ? (
            <Grid>
              <SelectField name="urssafFrequency" label={t("settings-urssaf-frequency")} defaultValue={prefs.urssafFrequency} options={[{ value: "monthly", label: t("settings-urssaf-monthly") }, { value: "quarterly", label: t("settings-urssaf-quarterly") }]} />
            </Grid>
          ) : (
            <input type="hidden" name="urssafFrequency" value={prefs.urssafFrequency} />
          )}
          <CheckboxField
            name="desSaturdayIsWorkingDay"
            defaultChecked={prefs.desSaturdayIsWorkingDay}
            label={t("settings-des-saturday")}
            hint={t("settings-des-saturday.hint")}
          />
          <div>
            <SubmitButton variant="secondary">{t("action-save")}</SubmitButton>
          </div>
        </ActionForm>
      </FormSection>

      {micro && (
        <FormSection title={t("settings-rates")} description={t("settings-rates-description")}>
          <ActionForm action={saveContributionRatesAction} success={t("settings-rates-saved")} className="flex flex-col gap-3">
            <ul className={cn(boxClass, "divide-y")}>
              {prefs.contributionRates.map((r) => (
                <li key={r.id} className="grid grid-cols-[minmax(0,1fr)_110px] items-center gap-4 px-4 py-3">
                  <CheckboxField name={`enabled.${r.id}`} defaultChecked={r.enabled} label={contributionLabel(t, r)} />
                  <InputGroup>
                    <InputGroupInput name={`rate.${r.id}`} defaultValue={r.rate} inputMode="decimal" aria-label={t("settings-rate-input", { label: contributionLabel(t, r) })} className="num text-right" />
                    <InputGroupAddon align="inline-end">
                      <InputGroupText>%</InputGroupText>
                    </InputGroupAddon>
                  </InputGroup>
                </li>
              ))}
            </ul>
            <div>
              <SubmitButton variant="secondary">{t("settings-save-rates")}</SubmitButton>
            </div>
          </ActionForm>
        </FormSection>
      )}
    </div>
  );
}

async function InvoicingTab() {
  const [series, prefs, { t }] = await Promise.all([listSeries(db()), getPreferences(db()), getI18n()]);
  const today = todayIn(prefs.timezone);
  return (
    <div className="flex flex-col">
      {series.map((s) => {
        const key = periodKey(s.resetPolicy, today);
        const counter = s.counters.find((c) => c.periodKey === key);
        const next = counter?.nextValue ?? 1;
        return (
          <FormSection
            key={s.id}
            title={s.kind === "invoice" ? t("settings-invoice-numbers") : t("settings-credit-note-numbers")}
            description={
              <>
                {t("settings-next-number")} <span className="num font-medium text-foreground">{formatNumber(s.template, next, today)}</span>
              </>
            }
          >
            <ActionForm action={saveSeriesAction} success={t("settings-numbering-saved")} className="flex flex-col gap-4">
              <input type="hidden" name="kind" value={s.kind} />
              <input type="hidden" name="periodKey" value={key} />
              <Grid>
                <TextField name="template" label={t("settings-format")} defaultValue={s.template} hint={t("settings-format.hint", { tokens: "{YYYY} {YY} {MM} {SEQ} {SEQ:3}" })} className="num" />
                <SelectField
                  name="resetPolicy"
                  label={t("settings-sequence")}
                  defaultValue={s.resetPolicy}
                  options={[
                    { value: "yearly", label: t("settings-sequence-yearly") },
                    { value: "never", label: t("settings-sequence-never") },
                  ]}
                />
                <TextField
                  name="nextValue"
                  type="number"
                  min={1}
                  label={key === "all" ? t("settings-next-value-all") : t("settings-next-value", { period: key })}
                  defaultValue={next}
                  hint={t("settings-next-value.hint")}
                />
              </Grid>
              <div>
                <SubmitButton variant="secondary">{t("action-save")}</SubmitButton>
              </div>
            </ActionForm>
          </FormSection>
        );
      })}
      <FormSection title={t("settings-defaults")} description={t("settings-defaults-description")}>
        <PreferencesForm prefs={prefs} t={t} />
      </FormSection>
    </div>
  );
}

function PreferencesForm({ prefs, t }: { prefs: Awaited<ReturnType<typeof getPreferences>>; t: Translate }) {
  return (
    <ActionForm action={savePreferencesAction} success={t("settings-preferences-saved")} className="flex flex-col gap-4">
      <Grid>
        <TextField name="timezone" label={t("settings-timezone")} defaultValue={prefs.timezone} hint={t("settings-timezone.hint")} />
        <SelectField name="defaultLanguage" label={t("settings-default-language")} defaultValue={prefs.defaultLanguage} options={languageOptions(t)} />
        <TextField name="defaultPaymentTermsDays" type="number" min={0} max={365} label={t("settings-default-terms")} defaultValue={prefs.defaultPaymentTermsDays} />
      </Grid>
      <div>
        <SubmitButton variant="secondary">{t("action-save")}</SubmitButton>
      </div>
    </ActionForm>
  );
}

async function AppearanceTab() {
  const [p, last, { t, intl }] = await Promise.all([getBusinessProfile(db()), latestIssuedInvoice(db()), getI18n()]);
  if (!p) return <Alert variant="warn">{t("settings-profile-first")}</Alert>;
  return (
    <div className="flex flex-col">
      <FormSection title={t("settings-logo")} description={t("settings-logo-description")}>
        <LogoForm hasLogo={Boolean(p.logoFileId)} />
      </FormSection>
      <ActionForm action={saveBusinessSectionAction.bind(null, "appearance")} success={t("settings-appearance-saved")} className="flex flex-col">
        <FormSection title={t("settings-color")}>
          <AccentColorField defaultValue={p.accentColor} sample={formatMoney(last?.total ?? "1250.00", last?.currency ?? "EUR", intl)} />
        </FormSection>
        <FormSection title={t("settings-content")}>
          <CheckboxField name="showWorkOrders" defaultChecked={p.showWorkOrders} label={t("settings-work-orders")} hint={t("settings-work-orders.hint")} />
          <TextAreaField name="extraLegal" label={t("settings-extra-legal")} defaultValue={p.extraLegal ?? ""} hint={t("settings-extra-legal.hint")} />
        </FormSection>
        <ActionBar>
          <SubmitButton>{t("settings-save-appearance")}</SubmitButton>
        </ActionBar>
      </ActionForm>
    </div>
  );
}

async function LegalTab() {
  const [prefs, { t }] = await Promise.all([getPreferences(db()), getI18n()]);
  return (
    <ActionForm action={saveMentionsAction} success={t("settings-mentions-saved")} className="flex flex-col">
      <Alert className="mb-6">{t("settings-mentions-notice")}</Alert>
      {prefs.legalMentions.map((m) => (
        <FormSection
          key={m.id}
          title={mentionLabel(t, m.id, m.label)}
          aside={<Badge variant={m.placement === "vat" ? "info" : "secondary"}>{m.placement === "vat" ? t("settings-placement-vat") : m.placement === "terms" ? t("settings-placement-terms") : t("settings-placement-footer")}</Badge>}
        >
          <CheckboxField name={`enabled.${m.id}`} defaultChecked={m.enabled} label={t("settings-mention-print")} />
          <div className="grid grid-cols-1 gap-4 @xl:grid-cols-2">
            <TextAreaField name={`en.${m.id}`} label={languageLabel(t, "en")} defaultValue={m.text.en} className="min-h-0" />
            <TextAreaField name={`fr.${m.id}`} label={languageLabel(t, "fr")} defaultValue={m.text.fr} />
          </div>
          <fieldset className="flex flex-wrap gap-x-5 gap-y-2">
            <legend className="mb-2 text-small font-medium text-soft-foreground">{t("settings-mention-regimes")}</legend>
            {TAX_REGIMES.map((r) => (
              <CheckboxField key={r} name={`regime.${m.id}.${r}`} defaultChecked={m.regimes.includes(r)} label={taxRegimeLabel(t, r)} />
            ))}
          </fieldset>
        </FormSection>
      ))}
      <ActionBar>
        <SubmitButton>{t("settings-save-mentions")}</SubmitButton>
      </ActionBar>
    </ActionForm>
  );
}

async function EmailTab() {
  const [prefs, profile, last, { t }] = await Promise.all([getPreferences(db()), getBusinessProfile(db()), latestIssuedInvoice(db()), getI18n()]);
  const sample: EmailTemplateDoc = {
    language: prefs.defaultLanguage,
    kind: "invoice",
    number: last?.number ?? "INV-2026-001",
    issueDate: last?.issueDate ?? todayIn(prefs.timezone),
    periodEnd: last?.periodEnd ?? null,
    serviceDate: null,
    dueDate: last?.dueDate ?? null,
    currency: last?.currency ?? "EUR",
    totals: { total: last?.total ?? "1250.00" },
    buyer: { name: last?.clientName ?? "Acme ApS" },
    seller: { name: profile?.tradeName ?? profile?.legalName ?? t("settings-email-sample-seller") },
  };
  return (
    <ActionForm action={saveEmailTemplateAction} success={t("settings-email-saved")} className="flex flex-col gap-5">
      <EmailTemplateEditor subject={prefs.emailSubjectTemplate} body={prefs.emailBodyTemplate} sample={sample} />
      <div>
        <SubmitButton>{t("settings-save-template")}</SubmitButton>
      </div>
    </ActionForm>
  );
}

async function AgentsTab() {
  const [tokens, apps, prefs, { t, locale }] = await Promise.all([listApiTokens(db()), connectedClients(), getPreferences(db()), getI18n()]);
  const day = (at: Date) => formatInstantDate(at, prefs.timezone, locale);
  const h = await headers();
  const origin = env().APP_URL ?? `${h.get("x-forwarded-proto") ?? "http"}://${h.get("x-forwarded-host") ?? h.get("host")}`;
  const mcpUrl = `${origin.replace(/\/+$/, "")}/api/mcp`;
  const ai = assistantConfig();
  const tr = t; // `t` names each token in the lists below.
  const activeApps = apps.filter((a) => a.activeTokens > 0);
  const inactiveApps = apps.filter((a) => a.activeTokens === 0);
  const activeTokens = tokens.filter((t) => !t.revokedAt);
  const revokedTokens = tokens.filter((t) => t.revokedAt);
  return (
    <div className="flex flex-col">
      <FormSection
        title={t("settings-connect")}
        description={t("settings-connect-description")}
      >
        <div className="flex items-center gap-2 rounded-xl bg-muted py-1.5 pl-3 pr-1.5">
          <Sparkles className="size-4 shrink-0 text-muted-foreground" />
          <code className="min-w-0 flex-1 truncate font-mono text-small">{mcpUrl}</code>
          <CopyIconButton value={mcpUrl} label={t("settings-copy-mcp-url")} />
        </div>
        <ul className={cn(boxClass, "flex flex-col divide-y")}>
          <Method icon={Plug} title={t("settings-method-oauth")}>
            {t("settings-method-oauth-description")}
          </Method>
          <Method icon={Terminal} title={t("settings-method-claude-code")}>
            <span className="mt-1 flex items-center gap-1 rounded-md bg-muted py-1 pl-2 pr-1">
              <code className="min-w-0 flex-1 truncate font-mono text-caption">claude mcp add --transport http {BRAND.slug} {mcpUrl}</code>
              <CopyIconButton value={`claude mcp add --transport http ${BRAND.slug} ${mcpUrl}`} label={t("settings-copy-command")} />
            </span>
          </Method>
          <Method icon={KeyRound} title={t("settings-method-token")}>
            {t("settings-method-token-description")} <code className="font-mono text-caption">Authorization: Bearer …</code>
          </Method>
        </ul>
      </FormSection>

      <FormSection title={t("settings-apps")} description={t("settings-apps-description")}>
        {apps.length === 0 ? (
          <ListEmpty className="py-6">{t("settings-apps-empty")}</ListEmpty>
        ) : (
          <>
            {activeApps.length > 0 ? (
              <Expandable className={boxClass} listClassName="divide-y" searchKeys={activeApps.map((a) => a.name)} noun={[t("settings-noun-app-one"), t("settings-noun-app-other")]}>
                {activeApps.map((a) => (
                  <AppRow key={a.id} app={a} t={t} day={day} />
                ))}
              </Expandable>
            ) : (
              <p className="text-control text-muted-foreground">{t("settings-apps-none-signed-in")}</p>
            )}
            {inactiveApps.length > 0 && (
              <Folded label={t("settings-apps-inactive", { count: inactiveApps.length })}>
                <Expandable listClassName="divide-y" searchKeys={inactiveApps.map((a) => a.name)} noun={[t("settings-noun-app-one"), t("settings-noun-app-other")]}>
                  {inactiveApps.map((a) => (
                    <AppRow key={a.id} app={a} t={t} day={day} />
                  ))}
                </Expandable>
              </Folded>
            )}
          </>
        )}
      </FormSection>

      <FormSection
        title={t("settings-tokens")}
        description={
          <>
            {t("settings-tokens-description")} (
            <TextLink variant="brand" className="inline" href="/api/v1/openapi.json">
              {t("settings-tokens-openapi")}
            </TextLink>
            ).
          </>
        }
      >
        {activeTokens.length > 0 && (
          <Expandable className={boxClass} listClassName="divide-y" searchKeys={activeTokens.map((t) => `${t.name} ${t.prefix} ${t.scopes.join("")}`)} noun={[t("settings-noun-token-one"), t("settings-noun-token-other")]}>
            {activeTokens.map((t) => (
              <TokenRow key={t.id} token={t} tr={tr} day={day} />
            ))}
          </Expandable>
        )}
        {revokedTokens.length > 0 && (
          <Folded label={t("settings-tokens-revoked", { count: revokedTokens.length })}>
            <Expandable listClassName="divide-y" searchKeys={revokedTokens.map((t) => `${t.name} ${t.prefix}`)} noun={[t("settings-noun-token-one"), t("settings-noun-token-other")]}>
              {revokedTokens.map((t) => (
                <TokenRow key={t.id} token={t} tr={tr} day={day} />
              ))}
            </Expandable>
          </Folded>
        )}
        <div className={cn(boxClass, "p-4")}>
          <p className="mb-3 text-control font-medium">{t("settings-token-new")}</p>
          <TokenCreator />
        </div>
      </FormSection>

      <FormSection
        title={t("settings-assistant")}
        description={t("settings-assistant-description")}
      >
        <DescriptionList
          items={[
            [t("settings-assistant-status"), ai.enabled ? <Badge variant="ok" dot>{t("settings-assistant-ready")}</Badge> : <Badge variant="warn" dot>{t("settings-assistant-not-configured", { variable: "AI_API_KEY" })}</Badge>],
            [t("settings-assistant-provider"), <code key="p" className="font-mono text-meta">{ai.baseUrl}</code>],
            [t("settings-assistant-model"), <code key="m" className="font-mono text-meta">{ai.model}</code>],
          ]}
        />
      </FormSection>
    </div>
  );
}

function Method({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children: React.ReactNode }) {
  return (
    <li className="grid grid-cols-[32px_minmax(0,1fr)] gap-x-3.5 px-4 py-3">
      <IconTile icon={Icon} className="row-span-2" />
      <p className="text-control font-medium">{title}</p>
      <div className="min-w-0 text-small leading-relaxed text-muted-foreground">{children}</div>
    </li>
  );
}

/** Secondary items (revoked, inactive) kept out of the way but one click away. */
function Folded({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <Collapsible className={cn(boxClass, "group")}>
      <CollapsibleTrigger className="flex h-10 w-full items-center gap-2 px-4 text-left text-small text-muted-foreground hover:text-foreground">
        <ChevronRight className="size-3.5 transition-transform group-data-[state=open]:rotate-90" />
        {label}
      </CollapsibleTrigger>
      <CollapsibleContent className="border-t">{children}</CollapsibleContent>
    </Collapsible>
  );
}

function AppRow({ app: a, t, day }: { app: Awaited<ReturnType<typeof connectedClients>>[number]; t: Translate; day: (at: Date) => string }) {
  return (
    <li className="flex items-center gap-3.5 px-4 py-3">
      <IconTile icon={Plug} />
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 text-control font-medium">
          <span className="truncate">{a.name}</span>
          {a.activeTokens > 0 ? <Badge variant="ok" dot>{t("settings-app-connected")}</Badge> : <Badge>{t("settings-app-not-signed-in")}</Badge>}
        </p>
        <p className="truncate text-meta text-muted-foreground">
          {(a.scopes ?? []).map((s) => scopeLabel(t, s)).join(", ") || t("settings-app-no-access")} · {a.lastUsedAt ? t("settings-last-used", { date: day(a.lastUsedAt) }) : t("settings-never-used")}
          {a.redirectUris[0] ? ` · ${safeHost(a.redirectUris[0])}` : ""}
        </p>
      </div>
      <AppDisconnect id={a.id} name={a.name} />
    </li>
  );
}

function TokenRow({ token: t, tr, day }: { token: Awaited<ReturnType<typeof listApiTokens>>[number]; tr: Translate; day: (at: Date) => string }) {
  return (
    <li className={cn("flex items-center gap-3.5 px-4 py-3", t.revokedAt && "opacity-60")}>
      <IconTile icon={KeyRound} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-control font-medium">
          {t.name} <span className="font-mono text-caption text-muted-foreground">{t.prefix}…</span>
        </p>
        <p className="truncate text-meta text-muted-foreground">
          {t.scopes.map((s) => scopeLabel(tr, s)).join(", ")} · {tr("settings-created", { date: day(t.createdAt) })}
          {" · "}
          {t.revokedAt ? tr("settings-revoked", { date: day(t.revokedAt) }) : t.lastUsedAt ? tr("settings-last-used", { date: day(t.lastUsedAt) }) : tr("settings-never-used")}
        </p>
      </div>
      {!t.revokedAt && <TokenRevoke id={t.id} />}
    </li>
  );
}

function safeHost(uri: string): string {
  try {
    const u = new URL(uri);
    return u.host || u.protocol;
  } catch {
    return "";
  }
}

async function SecurityTab() {
  const user = await requireUser();
  const [list, current, log, prefs, { t, locale, intl }] = await Promise.all([listSessions(db(), user.id), currentSessionId(), activityLog(db(), { perPage: 8 }), getPreferences(db()), getI18n()]);
  const sessionsSorted = [...list].sort((a, b) => Number(b.id === current) - Number(a.id === current));
  const time = new Intl.DateTimeFormat(intl, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: prefs.timezone });
  return (
    <div className="flex flex-col">
      <FormSection title={t("settings-password")} description={t("settings-password-description", { email: user.email })}>
        <ActionForm action={changePasswordAction} success={t("settings-password-changed")} resetOnSuccess className="flex max-w-sm flex-col gap-4">
          <TextField name="current" type="password" label={t("settings-password-current")} autoComplete="current-password" required />
          <TextField name="next" type="password" label={t("settings-password-new")} autoComplete="new-password" minLength={12} required hint={t("settings-password-new.hint", { min: 12 })} />
          <CheckboxField name="revokeAgents" label={t("settings-password-revoke-agents")} />
          <div>
            <SubmitButton variant="secondary">{t("settings-password-change")}</SubmitButton>
          </div>
        </ActionForm>
      </FormSection>

      <FormSection
        title={t("settings-sessions")}
        description={t("settings-sessions-description", { count: list.length })}
        aside={list.length > 1 ? <SignOutOthers /> : null}
      >
        <Expandable className={boxClass} listClassName="divide-y" searchKeys={sessionsSorted.map((s) => describeAgent(t, s.userAgent))} noun={[t("settings-noun-session-one"), t("settings-noun-session-other")]}>
          {sessionsSorted.map((s) => (
            <li key={s.id} className="flex items-center gap-3.5 px-4 py-3">
              <IconTile icon={/iPhone|Android|iPad/.test(s.userAgent ?? "") ? Smartphone : Monitor} />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 truncate text-control font-medium">
                  {describeAgent(t, s.userAgent)} {s.id === current && <Badge variant="info">{t("settings-session-current")}</Badge>}
                </p>
                <p className="truncate text-meta text-muted-foreground">
                  {t("settings-session-times", { active: time.format(s.lastSeenAt), expires: formatInstantDate(s.expiresAt, prefs.timezone, locale) })}
                </p>
              </div>
              {s.id !== current && <SessionRevoke id={s.id} />}
            </li>
          ))}
        </Expandable>
      </FormSection>

      <FormSection
        title={t("settings-activity-log")}
        description={t("settings-activity-log-description")}
        aside={
          <Link href="/settings/activity" className={buttonVariants({ variant: "secondary", size: "sm" })}>
            {t("settings-activity-full-log")} <span className="num text-faint">{log.total}</span>
          </Link>
        }
      >
        <ActivityList entries={log.rows} timeZone={prefs.timezone} grouped={false} />
        {log.total > log.rows.length && (
          <TextLink href="/settings/activity" arrow className="self-start">
            {t("settings-activity-older", { count: log.total - log.rows.length })}
          </TextLink>
        )}
      </FormSection>
    </div>
  );
}

function describeAgent(t: Translate, ua: string | null): string {
  if (!ua) return t("settings-browser-unknown");
  const browser = /Edg\//.test(ua) ? "Edge" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : t("settings-browser-generic");
  const os = /iPhone|iPad/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android" : /Mac OS X/.test(ua) ? "macOS" : /Windows/.test(ua) ? "Windows" : /Linux/.test(ua) ? "Linux" : "";
  return os ? t("settings-browser-on", { browser, os }) : browser;
}
