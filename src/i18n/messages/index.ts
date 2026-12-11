/**
 * Every message file, per language. Fluent files are bundled as text: the same source serves the
 * server and the browser. A new namespace is a new pair of files listed here.
 */
import type { Locale } from "../config";
import enCommon from "./en/common.ftl";
import enShell from "./en/shell.ftl";
import enAssistant from "./en/assistant.ftl";
import enOverview from "./en/overview.ftl";
import enInvoices from "./en/invoices.ftl";
import enClients from "./en/clients.ftl";
import enRevenue from "./en/revenue.ftl";
import enCompliance from "./en/compliance.ftl";
import enSettings from "./en/settings.ftl";
import enAuth from "./en/auth.ftl";
import enThresholds from "./en/thresholds.ftl";
import enDomain from "./en/domain.ftl";
import enErrors from "./en/errors.ftl";
import enTime from "./en/time.ftl";
import frCommon from "./fr/common.ftl";
import frShell from "./fr/shell.ftl";
import frAssistant from "./fr/assistant.ftl";
import frOverview from "./fr/overview.ftl";
import frInvoices from "./fr/invoices.ftl";
import frClients from "./fr/clients.ftl";
import frRevenue from "./fr/revenue.ftl";
import frCompliance from "./fr/compliance.ftl";
import frSettings from "./fr/settings.ftl";
import frAuth from "./fr/auth.ftl";
import frThresholds from "./fr/thresholds.ftl";
import frDomain from "./fr/domain.ftl";
import frErrors from "./fr/errors.ftl";
import frTime from "./fr/time.ftl";

export const MESSAGES: Record<Locale, string[]> = {
  en: [enCommon, enShell, enAssistant, enOverview, enInvoices, enClients, enRevenue, enCompliance, enSettings, enAuth, enThresholds, enDomain, enErrors, enTime],
  fr: [frCommon, frShell, frAssistant, frOverview, frInvoices, frClients, frRevenue, frCompliance, frSettings, frAuth, frThresholds, frDomain, frErrors, frTime],
};
