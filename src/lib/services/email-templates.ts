import { formatDateTime } from "../format-date";

function escapeHtml(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

// Email clients need inline colors instead of the portal's CSS variables.
const theme = {
  primary: "#7008e7", card: "#ffffff", foreground: "#171717",
  muted: "#f5f5f5", secondary: "#525252", border: "#e5e5e5",
};

export function welcomeTemplate(user: { name: string; email: string }, setupUrl: string, hours: number) {
  const subject = "Welcome to PropAccess – Set up your account";
  const greeting = `Welcome to PropAccess, ${user.name}!`;
  const intro = "Choose a password to sign in.";
  const notice = "If the link expires, select Forgot password on the sign-in page. If you weren’t expecting this invitation, you can ignore it.";
  const details = [
    ["Sign-in email", user.email],
    ["Link validity", `${hours} hours`],
  ];
  return actionEmail({
    subject, greeting, intro, details, notice, url: setupUrl, action: "Set up your account",
    category: "Account invitation", preview: "Choose your password to access PropAccess.",
  });
}

export function requestReviewTemplate(request: {
  property: { building: string; unitNo: string };
  requestedBy: { name: string };
  visitorName: string;
  visitorPhone: string | null;
  agentCompany: string | null;
  startAt: Date;
  endAt: Date;
  purpose: string;
}, url: string) {
  return actionEmail({
    subject: "New access request awaiting review",
    category: "Access requests",
    preview: "A new property access request needs your review.",
    greeting: "New access request",
    intro: `${request.requestedBy.name} requested access to ${request.property.building}, unit ${request.property.unitNo}.`,
    details: [
      ["Property", request.property.building],
      ["Unit", request.property.unitNo],
      ["Agent name", request.visitorName],
      ["Agent phone", request.visitorPhone || "Not provided"],
      ["Agent company", request.agentCompany || "Not provided"],
      ["Requested by", request.requestedBy.name],
      ["Start (Dubai)", formatDateTime(request.startAt)],
      ["End (Dubai)", formatDateTime(request.endAt)],
      ["Purpose", request.purpose],
    ],
    url, action: "Review Request",
    notice: "Sign in to PropAccess to review the documents and approve or reject this request.",
  });
}

function actionEmail({ subject, category, preview, greeting, intro, details, notice, url, action }: {
  subject: string; category: string; preview: string; greeting: string; intro: string;
  details: string[][]; notice: string; url: string; action: string;
}) {
  const text = [greeting, "", intro, action, url, "", ...details.map(([key, value]) => `${key}: ${value}`), "", notice].join("\n");
  const rows = details.map(([key, value]) => `<tr>
    <td style="width:38%;padding:8px 8px 8px 0;color:${theme.secondary}">${key}</td>
    <td style="padding:8px 0;font-weight:bold;overflow-wrap:anywhere;word-break:break-word">${escapeHtml(value)}</td>
  </tr>`).join("");
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${subject}</title></head>
<body style="margin:0;background:${theme.muted};font:15px/1.55 Arial,sans-serif;color:${theme.foreground}">
  <div style="display:none;max-height:0;overflow:hidden">${preview}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:28px 12px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:640px;table-layout:fixed;text-align:left;background:${theme.card};border:1px solid ${theme.border};border-top:5px solid ${theme.primary}">
      <tr><td style="padding:20px 24px;border-bottom:1px solid ${theme.border};font-size:21px;font-weight:bold">PropAccess</td></tr>
      <tr><td style="padding:26px 24px">
        <div style="color:${theme.primary};font-size:12px;font-weight:bold;letter-spacing:1px">${category.toUpperCase()}</div>
        <h1 style="font-size:26px;line-height:1.3;margin:10px 0 16px;overflow-wrap:anywhere">${escapeHtml(greeting)}</h1>
        <p style="margin:0;color:${theme.secondary};overflow-wrap:anywhere">${escapeHtml(intro)}</p>
        <table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0"><tr><td bgcolor="${theme.primary}">
          <a href="${escapeHtml(url)}" style="display:inline-block;padding:13px 22px;color:${theme.card};font-weight:bold;text-decoration:none">${action}</a>
        </td></tr></table>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="table-layout:fixed;font-size:14px;border-top:1px solid ${theme.border};border-bottom:1px solid ${theme.border}">${rows}</table>
        <p style="background:${theme.muted};margin:22px 0 0;padding:14px;font-size:13px;color:${theme.secondary}">${notice}</p>
      </td></tr>
      <tr><td align="center" style="padding:16px;background:${theme.muted};color:${theme.secondary};font-size:12px">This is an automated email from PropAccess.</td></tr>
    </table>
  </td></tr></table>
</body></html>`;
  return { subject, text, html };
}
