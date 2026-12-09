/** Industry / domain options when Super Admin registers a client. */
export const CLIENT_DOMAIN_OPTIONS = [
  "Real estate",
  "Education",
  "Industry",
  "Manufacturing & industry",
  "Healthcare",
  "Food & beverage",
  "E-commerce & retail",
  "Technology & SaaS",
  "Hospitality & travel",
  "Finance & insurance",
  "Professional services",
  "Other",
] as const;

export type ClientDomain = (typeof CLIENT_DOMAIN_OPTIONS)[number];

export function isClientDomain(value: string): value is ClientDomain {
  return (CLIENT_DOMAIN_OPTIONS as readonly string[]).includes(value);
}