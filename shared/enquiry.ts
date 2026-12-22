/** Options for the custom automation enquiry form, shared by the form and the API. */
export const AUTOMATION_TYPES = ["Excel", "Reporting", "Reconciliation", "Workflow", "Dashboards", "Admin process improvement", "Custom tools"] as const;
export const BUDGETS = ["Under R5,000", "R5,000 – R15,000", "R15,000 – R50,000", "R50,000+", "Not sure yet"] as const;
export const TIMELINES = ["As soon as possible", "Within 1 month", "1 – 3 months", "3+ months", "Just exploring"] as const;
export const ENQUIRY_STAGES = ["new", "qualified", "discovery", "proposal", "negotiation", "won", "lost"] as const;
export const STAGE_LABELS: Record<(typeof ENQUIRY_STAGES)[number], string> = {
  new: "New enquiry",
  qualified: "Qualified",
  discovery: "Discovery scheduled",
  proposal: "Proposal sent",
  negotiation: "Negotiation",
  won: "Won",
  lost: "Lost",
};
