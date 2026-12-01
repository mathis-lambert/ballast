import type { Language } from "../tax/regimes";

const en = {
  invoice: "Invoice",
  creditNote: "Credit note",
  draft: "Draft",
  from: "From",
  billTo: "Bill to",
  details: "Details",
  invoiceNumber: "Invoice no.",
  creditNoteNumber: "Credit note no.",
  issueDate: "Issue date",
  dueDate: "Due date",
  serviceDate: "Service date",
  servicePeriod: "Service period",
  reference: "Reference",
  creditedInvoice: "Credits invoice",
  description: "Description",
  hours: "Hours",
  days: "Days",
  qty: "Qty",
  hourlyRate: "Hourly rate",
  dailyRate: "Daily rate",
  unitPrice: "Unit price",
  amount: "Amount",
  subtotal: "Subtotal",
  vat: "VAT",
  totalDue: "Total due",
  totalCredited: "Total credited",
  workOrders: "Work orders",
  tasks: "Tasks",
  paymentDetails: "Payment details",
  beneficiary: "Beneficiary",
  bank: "Bank",
  iban: "IBAN",
  bic: "BIC / SWIFT",
  paymentReference: "Payment reference",
  paymentMethod: "Payment method",
  bankTransfer: "Bank transfer",
  paymentTerms: "Payment terms",
  notes: "Notes",
  vatNo: "VAT",
  regNo: "Reg. no.",
  siren: "SIREN",
  siret: "SIRET",
  ape: "APE",
  page: "Page",
  of: "of",
  to: "to",
};

export type Labels = typeof en;

const fr: Labels = {
  invoice: "Facture",
  creditNote: "Avoir",
  draft: "Brouillon",
  from: "Émetteur",
  billTo: "Facturé à",
  details: "Détails",
  invoiceNumber: "Facture n°",
  creditNoteNumber: "Avoir n°",
  issueDate: "Date d'émission",
  dueDate: "Échéance",
  serviceDate: "Date de réalisation",
  servicePeriod: "Période de prestation",
  reference: "Référence",
  creditedInvoice: "Avoir sur facture",
  description: "Désignation",
  hours: "Heures",
  days: "Jours",
  qty: "Qté",
  hourlyRate: "Taux horaire",
  dailyRate: "Taux journalier",
  unitPrice: "Prix unitaire",
  amount: "Montant HT",
  subtotal: "Total HT",
  vat: "TVA",
  totalDue: "Net à payer",
  totalCredited: "Total de l'avoir",
  workOrders: "Bons de commande",
  tasks: "Tâches",
  paymentDetails: "Coordonnées de paiement",
  beneficiary: "Bénéficiaire",
  bank: "Banque",
  iban: "IBAN",
  bic: "BIC / SWIFT",
  paymentReference: "Référence de paiement",
  paymentMethod: "Moyen de paiement",
  bankTransfer: "Virement bancaire",
  paymentTerms: "Conditions de paiement",
  notes: "Notes",
  vatNo: "TVA",
  regNo: "Immatriculation",
  siren: "SIREN",
  siret: "SIRET",
  ape: "APE",
  page: "Page",
  of: "sur",
  to: "au",
};

export function labels(language: Language): Labels {
  return language === "fr" ? fr : en;
}

export function defaultPaymentTerms(days: number, language: Language): string {
  if (language === "fr") {
    return days === 0
      ? "Paiement à réception de la facture, par virement bancaire."
      : `Paiement à ${days} jours à compter de la réception de la facture, par virement bancaire.`;
  }
  return days === 0
    ? "Payment due upon receipt of this invoice, by bank transfer."
    : `Payment due within ${days} days of receipt of this invoice, by bank transfer.`;
}
