/** About, legal, contact and accessibility pages. Legal text should be reviewed by an adviser. */
export const SUPPORT_EMAIL = "support@vertexstreamtechnologies.com";
export const LEGAL_UPDATED = "22 December 2026";

export type ContentPage = { title: string; description: string; sections: { heading: string; body: string[] }[] };

export const CONTENT_PAGES = {
  about: {
    title: "About MarqClean AI",
    description: "MarqClean AI is a business operations platform for cleaning data, reconciling transactions, automating repetitive work and reporting, built in South Africa by Vertex Stream Technologies.",
    sections: [
      {
        heading: "What we do",
        body: [
          "Your Business Operations, Simplified. MarqClean AI helps small businesses, accountants and operations teams turn messy spreadsheets and statements into clean, checked, decision-ready information.",
          "Clean Data. Smarter Workflows. Better Decisions. Alongside the data tools, the workspace keeps projects, service requests, clients, invoices and reports together.",
        ],
      },
      {
        heading: "How we build",
        body: [
          "Cleaning and matching use clear rules that you can inspect, and every tool shows its output before you download it.",
          "File processing happens on your device wherever possible. Where the platform stores information, such as your account and workspace records, we explain what and why in the Privacy Policy.",
        ],
      },
      {
        heading: "Who we are",
        body: ["MarqClean AI is a product of Vertex Stream Technologies, based in Johannesburg, South Africa."],
      },
    ],
  },
  privacy: {
    title: "Privacy Policy",
    description: "How MarqClean AI handles files, account information, workspace records, payments and contact requests, in line with POPIA and GDPR principles.",
    sections: [
      {
        heading: "Who is responsible",
        body: [
          "MarqClean AI is operated by Vertex Stream Technologies (South Africa). We are the responsible party for account and website information. For information you enter about your own clients and contacts, you remain the responsible party and we process it on your behalf.",
          `Questions and requests: ${SUPPORT_EMAIL}.`,
        ],
      },
      {
        heading: "Files you process in the tools",
        body: [
          "Cleaning, conversion, health checks and reconciliation run in your browser. The files themselves are not uploaded to our servers.",
          "If you choose to save a run while signed in, we store the file name, size, row and column counts and a result summary. A summary can include column names and, for reconciliations, up to 200 exception lines with references and amounts.",
        ],
      },
      {
        heading: "Account and workspace information",
        body: [
          "We store your name, email address, workspace name and settings, team memberships, and a password verifier. Your password is processed in your browser first and we never receive or store the password itself.",
          "We store what you enter in the workspace, such as projects, tasks, time entries, service tickets, contacts, deals, invoices, forms, form responses and trackers.",
          "If you send a support request or an automation enquiry, we store its contents and your contact details so we can reply.",
        ],
      },
      {
        heading: "Payments",
        body: [
          "Payments are handled by PayFast. We do not receive or store card numbers. We keep payment references, amounts, subscription status and invoices for accounting.",
        ],
      },
      {
        heading: "Service providers",
        body: [
          "We use Cloudflare for hosting and our database, PayFast for payments, and an email delivery provider (Resend) for account and notification emails. They process information only to provide these services, and may do so outside South Africa with appropriate safeguards.",
          "We do not sell personal information or use it for advertising.",
        ],
      },
      {
        heading: "Retention and security",
        body: [
          "We keep account and workspace information while your account is active. Deleting your account removes your user and the workspaces you own. Payment records and security logs can be kept longer where law or security requires it.",
          "Sessions use secure, HTTP-only cookies, access is checked on every request by workspace and role, and important actions are recorded in an audit log.",
        ],
      },
      {
        heading: "Your rights",
        body: [
          "You can see and export your information, correct it, or delete your account from Settings. You can also ask us to restrict or stop processing.",
          `Email ${SUPPORT_EMAIL} to make a request. If you are not satisfied, you may complain to the Information Regulator of South Africa or your local data protection authority.`,
        ],
      },
    ],
  },
  terms: {
    title: "Terms of Service",
    description: "The terms for using MarqClean AI, including accounts, plans, payments, acceptable use and liability.",
    sections: [
      {
        heading: "Using the service",
        body: [
          "You may use MarqClean AI to clean, convert, reconcile, organise and report on information you have the right to process.",
          "You must not use it to process data without permission, to break privacy or financial laws, or to support spam, fraud, abuse or unlawful activity.",
        ],
      },
      {
        heading: "Accounts and teams",
        body: [
          "Keep your sign-in details secure. You are responsible for activity in your workspace, including the people you invite and the access you give clients through portal links and forms.",
        ],
      },
      {
        heading: "Plans and payment",
        body: [
          "Paid plans are billed monthly in South African rand through PayFast and renew automatically until cancelled. You can cancel at any time and keep access until the end of the paid period.",
          "Plan limits are shown on the pricing page. We may change prices or limits with reasonable notice; changes do not apply to a period you have already paid for.",
          "If a renewal payment fails, access to paid features may be limited after a short grace period.",
        ],
      },
      {
        heading: "Templates and digital products",
        body: ["Purchased templates may be used within your business. Do not resell or redistribute them."],
      },
      {
        heading: "Your content",
        body: [
          "You keep ownership of your files and records. You grant us only the permission needed to store and process them to provide the service.",
        ],
      },
      {
        heading: "No professional advice",
        body: [
          "The service provides data processing and record keeping tools. It does not provide legal, accounting, audit, tax or compliance advice.",
          "Review cleaned, converted or reconciled results before importing them into other systems or relying on them.",
        ],
      },
      {
        heading: "Availability, warranties and liability",
        body: [
          "The service is provided as is and as available. We do not warrant that it will be uninterrupted or error-free, or that every match or cleaning result is complete or accurate for your purpose.",
          "To the maximum extent permitted by law, Vertex Stream Technologies is not liable for indirect, incidental, special, consequential or punitive damages, or for loss of data, revenue or opportunity arising from use of the service.",
          "Nothing in these terms limits liability that cannot be limited by law, including your rights under the Consumer Protection Act where it applies.",
        ],
      },
      {
        heading: "Changes and governing law",
        body: [
          "We may update the service and these terms. Continued use after notice of a change means you accept it.",
          "These terms are governed by the laws of South Africa.",
        ],
      },
    ],
  },
  cookies: {
    title: "Cookie Policy",
    description: "The cookies and browser storage MarqClean AI uses.",
    sections: [
      {
        heading: "Essential cookie",
        body: ["When you sign in we set one secure session cookie so you stay signed in for up to 30 days. It is removed when you sign out."],
      },
      {
        heading: "Browser storage",
        body: ["Your browser's local storage keeps preferences such as light or dark theme, sidebar state and some tool settings on your device."],
      },
      {
        heading: "Advertising and tracking",
        body: ["We do not use advertising or cross-site tracking cookies. Our hosting provider may process technical information to deliver and protect the site."],
      },
    ],
  },
  contact: {
    title: "Contact and support",
    description: "Get help with MarqClean AI, ask about plans, or request custom automation.",
    sections: [
      {
        heading: "Support",
        body: [
          `Email ${SUPPORT_EMAIL}. Signed-in customers can also open a ticket from Support in the dashboard and follow replies there.`,
          "For file problems, include the file type, rough row count, browser and what you were doing. Do not send sensitive statements or customer lists unless we agree a secure way to share them.",
        ],
      },
      {
        heading: "Sales and custom automation",
        body: ["Use the automation enquiry form to describe a process you want improved, or to ask about an Enterprise plan."],
      },
    ],
  },
  accessibility: {
    title: "Accessibility Statement",
    description: "MarqClean AI aims to be keyboard friendly, readable and usable on any modern device.",
    sections: [
      {
        heading: "Our commitment",
        body: [
          "We use semantic headings and tables, visible focus styles, labelled controls, light and dark themes and layouts that work on phones, tablets and desktops.",
        ],
      },
      {
        heading: "Feedback",
        body: [`If something is hard to use, email ${SUPPORT_EMAIL} with the page, browser and any assistive technology you use. We treat accessibility issues as product defects.`],
      },
    ],
  },
} satisfies Record<string, ContentPage>;

export type ContentPageKey = keyof typeof CONTENT_PAGES;
