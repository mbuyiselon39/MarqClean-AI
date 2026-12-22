import { newId, run } from "./core";
import type { Ctx } from "./http";

export type EmailTemplate =
  | "welcome" | "verification" | "password_reset" | "payment_confirmation" | "renewal"
  | "payment_failed" | "cancellation" | "support_ticket" | "support_reply" | "enquiry_received" | "enquiry_notification" | "plan_request_received" | "plan_request_notification" | "invitation";

type Data = Record<string, string>;

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

type Content = { subject: string; heading: string; lines: string[]; action?: { label: string; url: string } };

export function emailContent(template: EmailTemplate, d: Data): Content {
  switch (template) {
    case "welcome":
      return { subject: "Welcome to MarqClean AI", heading: `Welcome, ${d.name}`, lines: ["Your business operations, simplified.", "Upload your data, choose a tool, review the results and download them. Your files stay on your device."], action: { label: "Open your dashboard", url: d.url } };
    case "verification":
      return { subject: "Verify your email address", heading: "Confirm your email", lines: [`Hi ${d.name}, confirm that this address belongs to you.`, "The link expires in 48 hours."], action: { label: "Verify email", url: d.url } };
    case "password_reset":
      return { subject: "Reset your MarqClean AI password", heading: "Password reset", lines: ["Use the button below to choose a new password. The link expires in one hour.", "If you did not ask for this, you can ignore this email."], action: { label: "Choose a new password", url: d.url } };
    case "payment_confirmation":
      return { subject: `Payment received: ${d.plan}`, heading: "Thank you for your payment", lines: [`We received ${d.amount} for ${d.plan}.`, `Invoice ${d.invoice}.`], action: { label: "View billing", url: d.url } };
    case "renewal":
      return { subject: `Your ${d.plan} subscription renewed`, heading: "Subscription renewed", lines: [`We received ${d.amount}. Your ${d.plan} plan is active until ${d.until}.`, `Invoice ${d.invoice}.`], action: { label: "View billing", url: d.url } };
    case "payment_failed":
      return { subject: "Your MarqClean AI payment did not go through", heading: "Payment failed", lines: [`We could not renew your ${d.plan} plan.`, "Update your card with PayFast or subscribe again to keep paid features."], action: { label: "Fix billing", url: d.url } };
    case "cancellation":
      return { subject: "Your subscription was cancelled", heading: "Subscription cancelled", lines: [`Your ${d.plan} plan will not renew. You keep paid features until ${d.until}.`, "Your data stays in your account."], action: { label: "View subscription", url: d.url } };
    case "support_ticket":
      return { subject: `Support request received: ${d.subject}`, heading: "We received your request", lines: [`Ticket ${d.ticket}: ${d.subject}`, "We will reply in your dashboard and by email."], action: { label: "View ticket", url: d.url } };
    case "support_reply":
      return { subject: `New reply: ${d.subject}`, heading: "Support replied", lines: [`There is a new reply on "${d.subject}".`], action: { label: "Read reply", url: d.url } };
    case "enquiry_received":
      return { subject: "We received your automation enquiry", heading: `Thanks, ${d.name}`, lines: [`We received your enquiry for ${d.business}.`, "We will contact you to discuss your process and next steps."] };
    case "enquiry_notification":
      return { subject: `New enquiry: ${d.business}`, heading: "New sales enquiry", lines: [`${d.name} (${d.email}) from ${d.business}.`, `Type: ${d.type}. Budget: ${d.budget}. Timeline: ${d.timeline}.`, d.problem], action: { label: "Open pipeline", url: d.url } };
    case "plan_request_received":
      return { subject: `We received your ${d.plan} plan request`, heading: `Thanks, ${d.name}`, lines: [`We received your request for the ${d.plan} plan for ${d.business}.`, "We will reply by email about activating it. Nothing has been charged."] };
    case "plan_request_notification":
      return { subject: `Plan request: ${d.plan} for ${d.business}`, heading: "New plan request", lines: [`${d.name} (${d.email}) from ${d.business} asked for the ${d.plan} plan (${d.price}).`, ...(d.message ? [d.message] : [])], action: { label: "Open pipeline", url: d.url } };
    case "invitation":
      return { subject: `${d.inviter} invited you to ${d.org}`, heading: "You are invited", lines: [`Join ${d.org} on MarqClean AI as ${d.role}.`, "The link expires in 7 days."], action: { label: "Accept invitation", url: d.url } };
  }
}

export function renderEmail(content: Content) {
  const text = [content.heading, "", ...content.lines, "", content.action ? `${content.action.label}: ${content.action.url}` : "", "", "MarqClean AI"].join("\n");
  const html = `<!doctype html><html><body style="margin:0;background:#F8FAFC;font-family:Inter,Segoe UI,Arial,sans-serif;color:#0F172A">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" style="max-width:520px;background:#fff;border:1px solid #E2E8F0;border-radius:14px" cellpadding="0" cellspacing="0">
<tr><td style="background:#0B1220;border-radius:14px 14px 0 0;padding:18px 24px;color:#fff;font-weight:700">MarqClean AI</td></tr>
<tr><td style="padding:24px"><h1 style="font-size:20px;margin:0 0 12px">${esc(content.heading)}</h1>
${content.lines.map((l) => `<p style="margin:0 0 10px;color:#334155;line-height:1.55">${esc(l)}</p>`).join("")}
${content.action ? `<p style="margin:20px 0 0"><a href="${esc(content.action.url)}" style="background:#2563EB;color:#fff;text-decoration:none;font-weight:600;padding:12px 18px;border-radius:10px;display:inline-block">${esc(content.action.label)}</a></p>` : ""}
</td></tr></table></td></tr></table></body></html>`;
  return { html, text };
}

export const emailConfigured = (ctx: Ctx) => Boolean(ctx.env.RESEND_API_KEY && ctx.env.EMAIL_FROM);

export const supportAddress = (ctx: Ctx) => ctx.env.SUPPORT_EMAIL || "support@vertexstreamtechnologies.com";

/** Send through Resend and record the outcome. Never throws. */
export async function sendEmail(ctx: Ctx, to: string, template: EmailTemplate, data: Data, replyTo?: string) {
  const content = emailContent(template, data);
  let status: "sent" | "failed" | "not_configured" = "not_configured";
  let error: string | null = null;
  if (emailConfigured(ctx)) {
    try {
      const { html, text } = renderEmail(content);
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { authorization: `Bearer ${ctx.env.RESEND_API_KEY}`, "content-type": "application/json" },
        body: JSON.stringify({ from: ctx.env.EMAIL_FROM, to: [to], subject: content.subject, html, text, ...(replyTo ? { reply_to: replyTo } : {}) }),
      });
      status = response.ok ? "sent" : "failed";
      if (!response.ok) error = `HTTP ${response.status}: ${(await response.text()).slice(0, 300)}`;
    } catch (e) {
      status = "failed";
      error = e instanceof Error ? e.message.slice(0, 300) : "send failed";
    }
  }
  await run(ctx.db, "INSERT INTO email_outbox (id, to_email, template, subject, status, error, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    newId("eml"), to, template, content.subject, status, error, Date.now());
  return status;
}

/** Queue without delaying the response. */
export function queueEmail(ctx: Ctx, to: string, template: EmailTemplate, data: Data, replyTo?: string) {
  ctx.waitUntil(sendEmail(ctx, to, template, data, replyTo).catch(() => undefined));
}
