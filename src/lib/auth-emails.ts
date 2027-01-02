import type { Mail } from "./mail";

// The sign-in emails, in the look of the match email (the "Build Digest Email" node in n8n). They don't use the
// person's name: anyone can type any name, and any address, into the sign-up form.

const C = { navy: "#0b1f3a", glacier: "#dcebf5", lemon: "#f5e663", ink: "#13294b", soft: "#4a6584", white: "#ffffff" };
const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

const esc = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

type Content = { subject: string; heading: string; lines: string[]; button: { label: string; url: string }; footer: string };

function build(to: string, { subject, heading, lines, button, footer }: Content): Mail {
  const site = new URL("/", button.url).href;
  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light only"><title>${esc(subject)}</title>
<style>@media only screen and (max-width:480px){.wrap{padding:0 !important}.box{border-radius:0 !important}.px{padding-left:16px !important;padding-right:16px !important}}</style></head>
<body style="margin:0;padding:0;background:${C.glacier};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.glacier};"><tr><td class="wrap" align="center" style="padding:24px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="box" style="max-width:600px;background:${C.white};border-radius:16px;overflow:hidden;">
<tr><td class="px" style="background:${C.navy};padding:18px 24px;font:600 18px/1.2 ${FONT};letter-spacing:-0.01em;"><a href="${esc(site)}" style="color:${C.white};text-decoration:none;">Job Search</a></td></tr>
<tr><td class="px" style="padding:28px 24px 8px;font-family:${FONT};color:${C.ink};">
<div style="font-size:26px;line-height:1.2;font-weight:700;color:${C.navy};letter-spacing:-0.01em;margin:0 0 8px;">${esc(heading)}</div>
${lines.map((line) => `<div style="font-size:15px;line-height:1.55;margin:0 0 8px;">${esc(line)}</div>`).join("\n")}
</td></tr>
<tr><td class="px" style="padding:8px 24px 28px;"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td style="border-radius:10px;background:${C.lemon};"><a href="${esc(button.url)}" style="display:inline-block;padding:13px 20px;font:700 15px/1.2 ${FONT};color:${C.navy};text-decoration:none;border-radius:10px;">${esc(button.label)}</a></td></tr></table></td></tr>
</table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;"><tr><td class="px" style="padding:18px 24px 8px;font:13px/1.55 ${FONT};color:${C.soft};">${esc(footer)}</td></tr></table>
</td></tr></table></body></html>`;
  const text = [heading, "", ...lines, "", `${button.label}: ${button.url}`, "", footer].join("\n");
  return { to, subject, html, text };
}

export const confirmEmail = (to: string, url: string) =>
  build(to, {
    subject: "Confirm your email for Job Search",
    heading: "Confirm your email",
    lines: ["Press the button to finish creating your account and sign in. The link works for 24 hours."],
    button: { label: "Confirm my email", url },
    footer: "You get this because someone used this email to create an account on Job Search. If it wasn’t you, don’t press the button. Nothing happens without it.",
  });

export const resetEmail = (to: string, url: string) =>
  build(to, {
    subject: "Set a new password for Job Search",
    heading: "Set a new password",
    lines: ["Press the button to choose a new password. The link works for 1 hour, and once."],
    button: { label: "Set a new password", url },
    footer: "You get this because someone asked for a new password for this email on Job Search. If it wasn’t you, ignore it. Your password stays the same.",
  });

export const existingAccountEmail = (to: string, url: string) =>
  build(to, {
    subject: "You already have a Job Search account",
    heading: "You already have an account",
    lines: ["Someone just tried to create an account with this email, but it already has one. Sign in with Google or your password. If you don’t have a password, press “Forgot password?” to set one."],
    button: { label: "Sign in", url },
    footer: "If it wasn’t you, ignore this email. Nothing has changed.",
  });
