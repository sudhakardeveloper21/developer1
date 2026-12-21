import { EMAIL_BRAND, logoUrl, portalUrl, privacyUrl, supportEmail, supportPhone, supportUrl, websiteUrl } from "./brand.js";
import { escapeAttr, escapeHtml } from "./escape.js";

export function brandHeader(): string {
  const logo = logoUrl();
  const logoBlock = logo
    ? `<img src="${escapeAttr(logo)}" alt="${escapeAttr(EMAIL_BRAND.companyName)}" width="148" style="display:block;border:0;outline:none;text-decoration:none;max-width:148px;height:auto;" />`
    : `<div style="font-family:Arial,Helvetica,sans-serif;font-size:20px;line-height:26px;font-weight:700;color:#FFFFFF;">${escapeHtml(EMAIL_BRAND.productName)}</div>
       <div style="font-family:Arial,Helvetica,sans-serif;font-size:11px;line-height:16px;letter-spacing:1.4px;text-transform:uppercase;color:${EMAIL_BRAND.accentBlue};">by Urban Nexus</div>`;
  return `<tr>
    <td style="background:${EMAIL_BRAND.darkNavy};padding:28px 32px;">
      ${logoBlock}
    </td>
  </tr>`;
}

export function greeting(name: string): string {
  return `<p style="margin:0 0 16px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:24px;color:${EMAIL_BRAND.text};">Hi ${escapeHtml(name)},</p>`;
}

export function sectionHeading(title: string): string {
  return `<h1 style="margin:0 0 16px;font-family:Arial,Helvetica,sans-serif;font-size:24px;line-height:32px;font-weight:700;color:${EMAIL_BRAND.primaryNavy};">${escapeHtml(title)}</h1>`;
}

export function paragraph(text: string): string {
  return `<p style="margin:0 0 16px;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:24px;color:${EMAIL_BRAND.text};">${escapeHtml(text)}</p>`;
}

export function richParagraph(html: string): string {
  return `<p style="margin:0 0 16px;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:24px;color:${EMAIL_BRAND.text};">${html}</p>`;
}

export function primaryButton(label: string, href: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 20px;">
    <tr>
      <td style="background:${EMAIL_BRAND.primaryNavy};border-radius:8px;">
        <a href="${escapeAttr(href)}" style="display:inline-block;padding:12px 22px;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:20px;font-weight:700;color:#FFFFFF;text-decoration:none;">${escapeHtml(label)}</a>
      </td>
    </tr>
  </table>`;
}

export function secondaryLink(label: string, href: string): string {
  return `<p style="margin:0 0 16px;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:22px;"><a href="${escapeAttr(href)}" style="color:${EMAIL_BRAND.primaryNavy};text-decoration:underline;">${escapeHtml(label)}</a></p>`;
}

export function otpDisplay(code: string): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 20px;">
    <tr>
      <td align="center" style="background:${EMAIL_BRAND.softBrand};border:1px solid ${EMAIL_BRAND.border};border-radius:12px;padding:20px 16px;">
        <div style="font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:18px;letter-spacing:1.2px;text-transform:uppercase;color:${EMAIL_BRAND.muted};">Verification code</div>
        <div style="margin-top:8px;font-family:Arial,Helvetica,sans-serif;font-size:32px;line-height:40px;letter-spacing:8px;font-weight:700;color:${EMAIL_BRAND.primaryNavy};">${escapeHtml(code)}</div>
      </td>
    </tr>
  </table>`;
}

export function infoTable(rows: Array<{ label: string; value: string }>): string {
  const body = rows
    .filter((row) => row.value)
    .map((row) => `<tr>
      <td style="padding:10px 12px;border-bottom:1px solid ${EMAIL_BRAND.border};font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:20px;color:${EMAIL_BRAND.muted};width:38%;">${escapeHtml(row.label)}</td>
      <td style="padding:10px 12px;border-bottom:1px solid ${EMAIL_BRAND.border};font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:20px;color:${EMAIL_BRAND.text};">${escapeHtml(row.value)}</td>
    </tr>`)
    .join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px;border:1px solid ${EMAIL_BRAND.border};border-radius:8px;overflow:hidden;">${body}</table>`;
}

export function statusIndicator(status: string): string {
  return `<p style="margin:0 0 16px;"><span style="display:inline-block;padding:4px 10px;border-radius:999px;background:${EMAIL_BRAND.softBrand};font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:18px;font-weight:700;color:${EMAIL_BRAND.primaryNavy};">${escapeHtml(status)}</span></p>`;
}

export function securityNotice(text: string): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px;">
    <tr>
      <td style="background:#F8FAFC;border:1px solid ${EMAIL_BRAND.border};border-radius:8px;padding:14px 16px;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:20px;color:${EMAIL_BRAND.muted};">${escapeHtml(text)}</td>
    </tr>
  </table>`;
}

export function supportSection(): string {
  const email = supportEmail();
  const phone = supportPhone();
  const support = supportUrl();
  const details = [email ? `Email: ${email}` : "", phone ? `Phone: ${phone}` : "", support ? `Support: ${support}` : ""].filter(Boolean);
  const body = details.length
    ? details.map((line) => escapeHtml(line)).join("<br />")
    : "For assistance, contact our support team through your Content Club workspace.";
  return `<p style="margin:0 0 8px;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:20px;color:${EMAIL_BRAND.muted};">${body}</p>`;
}

export function emailFooter(): string {
  const year = new Date().getFullYear();
  const links = [
    websiteUrl() ? `<a href="${escapeAttr(websiteUrl())}" style="color:${EMAIL_BRAND.accentBlue};text-decoration:none;">Website</a>` : "",
    privacyUrl() ? `<a href="${escapeAttr(privacyUrl())}" style="color:${EMAIL_BRAND.accentBlue};text-decoration:none;">Privacy</a>` : "",
    supportUrl() ? `<a href="${escapeAttr(supportUrl())}" style="color:${EMAIL_BRAND.accentBlue};text-decoration:none;">Support</a>` : "",
  ].filter(Boolean);
  return `<tr>
    <td style="padding:24px 32px;background:${EMAIL_BRAND.background};">
      <p style="margin:0 0 8px;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:20px;font-weight:700;color:${EMAIL_BRAND.primaryNavy};">${escapeHtml(EMAIL_BRAND.companyName)}</p>
      <p style="margin:0 0 8px;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:18px;color:${EMAIL_BRAND.muted};">This is an automated notification related to your Content Club account.</p>
      ${supportSection()}
      ${links.length ? `<p style="margin:8px 0;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:18px;color:${EMAIL_BRAND.muted};">${links.join(" · ")}</p>` : ""}
      <p style="margin:8px 0 0;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:18px;color:${EMAIL_BRAND.muted};">© ${year} ${escapeHtml(EMAIL_BRAND.companyName)}</p>
    </td>
  </tr>`;
}

export function textFooter(): string {
  const lines = [
    "",
    EMAIL_BRAND.companyName,
    "This is an automated notification related to your Content Club account.",
    supportEmail() ? `Support email: ${supportEmail()}` : "For assistance, contact our support team through your Content Club workspace.",
    supportPhone() ? `Support phone: ${supportPhone()}` : "",
    websiteUrl() ? `Website: ${websiteUrl()}` : "",
    privacyUrl() ? `Privacy: ${privacyUrl()}` : "",
    `© ${new Date().getFullYear()} ${EMAIL_BRAND.companyName}`,
  ];
  return lines.filter((line, index) => line || index === 0).join("\n");
}

export function textInfo(rows: Array<{ label: string; value: string }>): string {
  return rows.filter((row) => row.value).map((row) => `${row.label}: ${row.value}`).join("\n");
}

export { portalUrl };
