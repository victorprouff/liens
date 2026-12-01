import nodemailer from "nodemailer";
import { rateLimit, clientIpKey } from "./rate-limit";

const translations = {
  fr: {
    subject: "Votre lien de connexion — liens.app",
    greeting: "Bonjour,",
    body: "Cliquez sur le bouton ci-dessous pour vous connecter à liens.app. Ce lien est valable 24 heures et ne peut être utilisé qu'une seule fois.",
    button: "Se connecter",
    ignore: "Si vous n'avez pas demandé ce lien, ignorez simplement cet email.",
    footer: "Cet email a été envoyé par liens.app",
  },
  en: {
    subject: "Your sign-in link — liens.app",
    greeting: "Hello,",
    body: "Click the button below to sign in to liens.app. This link is valid for 24 hours and can only be used once.",
    button: "Sign in",
    ignore: "If you didn't request this link, you can safely ignore this email.",
    footer: "This email was sent by liens.app",
  },
  es: {
    subject: "Tu enlace de inicio de sesión — liens.app",
    greeting: "Hola,",
    body: "Haz clic en el botón de abajo para iniciar sesión en liens.app. Este enlace es válido durante 24 horas y solo puede usarse una vez.",
    button: "Iniciar sesión",
    ignore: "Si no solicitaste este enlace, ignora este email.",
    footer: "Este email fue enviado por liens.app",
  },
  de: {
    subject: "Dein Anmelde-Link — liens.app",
    greeting: "Hallo,",
    body: "Klicke auf den Button unten, um dich bei liens.app anzumelden. Dieser Link ist 24 Stunden gültig und kann nur einmal verwendet werden.",
    button: "Anmelden",
    ignore: "Wenn du diesen Link nicht angefordert hast, ignoriere diese E-Mail einfach.",
    footer: "Diese E-Mail wurde von liens.app gesendet",
  },
  it: {
    subject: "Il tuo link di accesso — liens.app",
    greeting: "Ciao,",
    body: "Clicca sul pulsante qui sotto per accedere a liens.app. Questo link è valido per 24 ore e può essere utilizzato una sola volta.",
    button: "Accedi",
    ignore: "Se non hai richiesto questo link, ignora semplicemente questa email.",
    footer: "Questa email è stata inviata da liens.app",
  },
} as const;

type Locale = keyof typeof translations;

function buildHtml(url: string, t: (typeof translations)[Locale]): string {
  return `<!DOCTYPE html>
<html lang="fr">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f8fafc;padding:40px 16px;">
    <tr><td align="center">
      <table width="520" cellpadding="0" cellspacing="0" style="max-width:520px;width:100%;background:#ffffff;border-radius:12px;border:1px solid #e2e8f0;">
        <!-- Header -->
        <tr>
          <td align="center" style="padding:28px 40px 24px;border-bottom:1px solid #f1f5f9;">
            <span style="font-size:22px;font-weight:700;color:#111827;letter-spacing:-0.5px;">liens.app</span>
          </td>
        </tr>
        <!-- Body -->
        <tr>
          <td style="padding:36px 40px 28px;">
            <p style="margin:0 0 12px;font-size:15px;color:#374151;">${t.greeting}</p>
            <p style="margin:0 0 28px;font-size:15px;color:#6b7280;line-height:1.65;">${t.body}</p>
            <table cellpadding="0" cellspacing="0">
              <tr>
                <td style="border-radius:8px;background:#111827;">
                  <a href="${url}" style="display:inline-block;padding:13px 32px;color:#ffffff;font-size:15px;font-weight:600;text-decoration:none;border-radius:8px;">${t.button}</a>
                </td>
              </tr>
            </table>
            <p style="margin:28px 0 0;font-size:13px;color:#9ca3af;">${t.ignore}</p>
          </td>
        </tr>
        <!-- Footer -->
        <tr>
          <td align="center" style="padding:20px 40px;border-top:1px solid #f1f5f9;">
            <p style="margin:0;font-size:12px;color:#d1d5db;">${t.footer}</p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

export async function sendVerificationRequest({
  identifier,
  url,
  provider,
  request,
}: {
  identifier: string;
  url: string;
  provider: { server?: unknown; from?: string };
  request: Request;
}) {
  const ipKey = clientIpKey(new Headers(request.headers));
  const byIp = rateLimit(`magic:ip:${ipKey}`, 5, 10 * 60_000);
  const byEmail = rateLimit(`magic:email:${identifier}`, 3, 10 * 60_000);
  if (!byIp.allowed || !byEmail.allowed) throw new Error("Too many requests");

  const cookieHeader = request.headers.get("cookie") ?? "";
  const localeCookie = cookieHeader.match(/NEXT_LOCALE=([^;]+)/);
  const locale = (localeCookie?.[1] ?? "fr") as Locale;
  const t = translations[locale] ?? translations.fr;

  // Encode locale in the callbackUrl so it survives cross-browser/device clicks
  let finalUrl = url;
  try {
    const magicUrl = new URL(url);
    const callbackUrl = magicUrl.searchParams.get("callbackUrl");
    if (callbackUrl) {
      const cb = new URL(callbackUrl, magicUrl.origin);
      cb.searchParams.set("locale", locale);
      magicUrl.searchParams.set("callbackUrl", cb.toString());
      finalUrl = magicUrl.toString();
    }
  } catch {
    // keep original url if parsing fails
  }

  const transport = nodemailer.createTransport(
    provider.server as Parameters<typeof nodemailer.createTransport>[0]
  );

  await transport.sendMail({
    from: provider.from,
    to: identifier,
    subject: t.subject,
    text: `${t.greeting}\n\n${t.body}\n\n${finalUrl}\n\n${t.ignore}`,
    html: buildHtml(finalUrl, t),
  });
}
