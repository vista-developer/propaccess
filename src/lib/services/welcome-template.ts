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
  const text = [greeting, "", intro, setupUrl, "", ...details.map(([key, value]) => `${key}: ${value}`), "", notice].join("\n");
  const rows = details.map(([key, value]) => `<tr>
    <td style="width:38%;padding:8px 8px 8px 0;color:${theme.secondary}">${key}</td>
    <td style="padding:8px 0;font-weight:bold;overflow-wrap:anywhere;word-break:break-word">${escapeHtml(value)}</td>
  </tr>`).join("");
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${subject}</title></head>
<body style="margin:0;background:${theme.muted};font:15px/1.55 Arial,sans-serif;color:${theme.foreground}">
  <div style="display:none;max-height:0;overflow:hidden">Choose your password to access PropAccess.</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:28px 12px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:640px;table-layout:fixed;text-align:left;background:${theme.card};border:1px solid ${theme.border};border-top:5px solid ${theme.primary}">
      <tr><td style="padding:20px 24px;border-bottom:1px solid ${theme.border};font-size:21px;font-weight:bold">PropAccess</td></tr>
      <tr><td style="padding:26px 24px">
        <div style="color:${theme.primary};font-size:12px;font-weight:bold;letter-spacing:1px">ACCOUNT INVITATION</div>
        <h1 style="font-size:26px;line-height:1.3;margin:10px 0 16px;overflow-wrap:anywhere">${escapeHtml(greeting)}</h1>
        <p style="margin:0;color:${theme.secondary}">${intro}</p>
        <table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0"><tr><td bgcolor="${theme.primary}">
          <a href="${escapeHtml(setupUrl)}" style="display:inline-block;padding:13px 22px;color:${theme.card};font-weight:bold;text-decoration:none">Set up your account</a>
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
