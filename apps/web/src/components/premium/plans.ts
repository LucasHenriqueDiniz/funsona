// What the page shows. What is charged is decided by the API.
export const PLANS = {
  month: { label: "Por mês", price: "4,90", every: "por mês", note: "Cobrado todo mês." },
  year: { label: "Por ano", price: "39", every: "por ano", note: "Sai por R$ 3,25 por mês: quatro meses de graça." },
} as const;
export type Plan = keyof typeof PLANS;
