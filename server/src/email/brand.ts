import { env } from "../config/env.js";

export const EMAIL_BRAND = {
  companyName: "Content Club by Urban Nexus",
  productName: "Content Club",
  senderDisplayName: "Content Club | Urban Nexus",
  primaryNavy: "#163C6D",
  darkNavy: "#102846",
  accentBlue: "#6E95D1",
  softBrand: "#F6EDED",
  background: "#F4F6FA",
  card: "#FFFFFF",
  text: "#0F172A",
  muted: "#64748B",
  border: "#E2E8F0",
  maxWidth: 600,
} as const;

export function publicAppUrl(): string {
  return env.appUrl.replace(/\/$/, "");
}

export function logoUrl(): string {
  const configured = (process.env.EMAIL_LOGO_URL || "").trim();
  if (configured) return configured;
  return "";
}

export function supportEmail(): string {
  return (process.env.SUPPORT_EMAIL || "").trim();
}

export function supportPhone(): string {
  return (process.env.SUPPORT_PHONE || "").trim();
}

export function websiteUrl(): string {
  return publicAppUrl();
}

export function privacyUrl(): string {
  return (process.env.PRIVACY_URL || "").trim();
}

export function supportUrl(): string {
  return (process.env.SUPPORT_URL || "").trim();
}

export function portalUrl(path: string): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${publicAppUrl()}${normalized}`;
}
