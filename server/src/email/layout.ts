import { EMAIL_BRAND } from "./brand.js";
import { brandHeader, emailFooter } from "./components.js";
import { escapeHtml } from "./escape.js";

export type RenderedEmail = {
  subject: string;
  html: string;
  text: string;
};

export function renderEmailLayout(input: { title: string; preheader?: string; bodyHtml: string }): string {
  const preheader = escapeHtml(input.preheader || input.title);
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(input.title)}</title>
</head>
<body style="margin:0;padding:0;background:${EMAIL_BRAND.background};">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${preheader}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${EMAIL_BRAND.background};">
    <tr>
      <td align="center" style="padding:24px 12px;">
        <table role="presentation" width="${EMAIL_BRAND.maxWidth}" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:${EMAIL_BRAND.maxWidth}px;background:${EMAIL_BRAND.card};border:1px solid ${EMAIL_BRAND.border};border-radius:16px;overflow:hidden;">
          ${brandHeader()}
          <tr>
            <td style="padding:32px;">
              ${input.bodyHtml}
              <p style="margin:24px 0 0;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:24px;color:${EMAIL_BRAND.text};">Best regards,<br />The Content Club Team</p>
            </td>
          </tr>
          ${emailFooter()}
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}
