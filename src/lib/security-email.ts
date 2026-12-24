import { sendMail } from "@/lib/mailer";
import { emailTranslator } from "@/lib/email-i18n";
import { getAppUrl } from "@/lib/app-url";

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/** Simple branded HTML email: a paragraph, an optional button, a footnote. */
function buildHtml({ lang, greeting, body, button, url, note, footer }: {
  lang: string; greeting: string; body: string; button?: string; url?: string; note: string; footer: string;
}): string {
  const cta = button && url
    ? `<table cellpadding="0" cellspacing="0"><tr><td style="border-radius:8px;background:#111827;">
        <a href="${escapeHtml(url)}" style="display:inline-block;padding:13px 32px;color:#ffffff;font-size:15px;font-weight:600;text-decoration:none;border-radius:8px;">${escapeHtml(button)}</a>
      </td></tr></table>`
    : "";
  return `<!DOCTYPE html>
<html lang="${lang}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f8fafc;padding:40px 16px;">
    <tr><td align="center">
      <table width="520" cellpadding="0" cellspacing="0" style="max-width:520px;width:100%;background:#ffffff;border-radius:12px;border:1px solid #e2e8f0;">
        <tr><td align="center" style="padding:28px 40px 24px;border-bottom:1px solid #f1f5f9;">
          <span style="font-size:22px;font-weight:700;color:#111827;letter-spacing:-0.5px;">liens.app</span>
        </td></tr>
        <tr><td style="padding:36px 40px 28px;">
          <p style="margin:0 0 12px;font-size:15px;color:#374151;">${escapeHtml(greeting)}</p>
          <p style="margin:0 0 28px;font-size:15px;color:#6b7280;line-height:1.65;">${escapeHtml(body)}</p>
          ${cta}
          <p style="margin:28px 0 0;font-size:13px;color:#9ca3af;">${escapeHtml(note)}</p>
        </td></tr>
        <tr><td align="center" style="padding:20px 40px;border-top:1px solid #f1f5f9;">
          <p style="margin:0;font-size:12px;color:#d1d5db;">${escapeHtml(footer)}</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

/** Link to choose a new password (forgotten password, or account that only used magic links). */
export async function sendPasswordResetEmail({ email, language, url }: { email: string; language: string | null; url: string }) {
  const { locale, t } = await emailTranslator(language, "securityEmail");
  const content = {
    greeting: t("greeting"),
    body: t("resetBody"),
    button: t("resetButton"),
    note: t("resetIgnore"),
    footer: t("footer"),
  };
  await sendMail({
    to: email,
    subject: t("resetSubject"),
    text: `${content.greeting}\n\n${content.body}\n\n${url}\n\n${content.note}`,
    html: buildHtml({ lang: locale, ...content, url }),
  });
}

/** Security notice after a passkey was added. Never throws. */
export async function sendPasskeyAddedEmail({ email, language, name }: { email: string; language: string | null; name: string }) {
  try {
    const { locale, t } = await emailTranslator(language, "securityEmail");
    const url = `${getAppUrl()}/dashboard/settings`;
    const content = {
      greeting: t("greeting"),
      body: t("passkeyAddedBody", { name }),
      button: t("passkeyAddedButton"),
      note: t("passkeyAddedNote"),
      footer: t("footer"),
    };
    await sendMail({
      to: email,
      subject: t("passkeyAddedSubject"),
      text: `${content.greeting}\n\n${content.body}\n\n${url}\n\n${content.note}`,
      html: buildHtml({ lang: locale, ...content, url }),
    });
  } catch (err) {
    console.error("[security-email] passkey notice failed:", err);
  }
}

/** Security notice after the password was changed through a reset link. Never throws. */
export async function sendPasswordChangedEmail({ email, language }: { email: string; language: string | null }) {
  try {
    const { locale, t } = await emailTranslator(language, "securityEmail");
    const content = { greeting: t("greeting"), body: t("passwordChangedBody"), note: t("passwordChangedNote"), footer: t("footer") };
    await sendMail({
      to: email,
      subject: t("passwordChangedSubject"),
      text: `${content.greeting}\n\n${content.body}\n\n${content.note}`,
      html: buildHtml({ lang: locale, ...content }),
    });
  } catch (err) {
    console.error("[security-email] password notice failed:", err);
  }
}

/** Link sent to the NEW address: the change only happens once it is opened. */
export async function sendEmailChangeConfirmEmail({ email, language, url }: { email: string; language: string | null; url: string }) {
  const { locale, t } = await emailTranslator(language, "securityEmail");
  const content = {
    greeting: t("greeting"),
    body: t("emailChangeBody", { email }),
    button: t("emailChangeButton"),
    note: t("emailChangeIgnore"),
    footer: t("footer"),
  };
  await sendMail({
    to: email,
    subject: t("emailChangeSubject"),
    text: `${content.greeting}\n\n${content.body}\n\n${url}\n\n${content.note}`,
    html: buildHtml({ lang: locale, ...content, url }),
  });
}

/** Security notice to the OLD address once the change is confirmed. Never throws. */
export async function sendEmailChangedNotice({ email, newEmail, language }: { email: string; newEmail: string; language: string | null }) {
  try {
    const { locale, t } = await emailTranslator(language, "securityEmail");
    const content = {
      greeting: t("greeting"),
      body: t("emailChangedBody", { email: newEmail }),
      note: t("emailChangedNote"),
      footer: t("footer"),
    };
    await sendMail({
      to: email,
      subject: t("emailChangedSubject"),
      text: `${content.greeting}\n\n${content.body}\n\n${content.note}`,
      html: buildHtml({ lang: locale, ...content }),
    });
  } catch (err) {
    console.error("[security-email] email change notice failed:", err);
  }
}

/** Sign-up on liens.app: the page goes online once this link is used. */
export async function sendSignupConfirmEmail({ email, language, url }: { email: string; language: string | null; url: string }) {
  const { locale, t } = await emailTranslator(language, "securityEmail");
  const content = {
    greeting: t("greeting"),
    body: t("signupBody"),
    button: t("signupButton"),
    note: t("signupIgnore"),
    footer: t("footer"),
  };
  await sendMail({
    to: email,
    subject: t("signupSubject"),
    text: `${content.greeting}\n\n${content.body}\n\n${url}\n\n${content.note}`,
    html: buildHtml({ lang: locale, ...content, url }),
  });
}
