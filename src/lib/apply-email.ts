/**
 * Links that open an application email n8n wrote, ready for the person to send from their own mailbox.
 * Links can't attach files, so the person attaches their CV before sending.
 */

// Addresses come from job ads, so only plain ones are used: nothing that could break out of a link.
const PLAIN_EMAIL = /^[^\s@<>()[\]\\,;:"'?&#%/]+@[^\s@<>()[\]\\,;:"'?&#%/]+\.[a-z]{2,}$/i;

export function plainEmail(value: string | null | undefined): string | null {
  const email = value?.trim();
  return email && email.length <= 254 && PLAIN_EMAIL.test(email) ? email : null;
}

/** Gmail opens the account named in authuser; only worth naming for a Gmail address. */
export function gmailAccount(email: string | null | undefined): string | null {
  const plain = plainEmail(email);
  return plain && /@(gmail|googlemail)\.com$/i.test(plain) ? plain : null;
}

type Draft = { to: string; subject: string; body: string };

/** Gmail's compose window with To, Subject and the message filled in. */
export function gmailComposeUrl({ to, subject, body }: Draft, account?: string | null): string {
  const params = [
    ["view", "cm"],
    ["fs", "1"],
    ["to", to],
    ["su", subject],
    ["body", body],
    ...(account ? [["authuser", account]] : []),
  ];
  return "https://mail.google.com/mail/?" + params.map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("&");
}

/** The device's own email app (the Gmail app on most Android phones). */
export function mailtoUrl({ to, subject, body }: Draft): string {
  return `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body.replace(/\r?\n/g, "\r\n"))}`;
}
