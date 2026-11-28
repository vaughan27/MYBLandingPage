// Describes each thing managers can edit. ContentManager renders any of these,
// so adding another managed list is one more entry here plus a backend route.

const formatDate = (iso) =>
  iso
    ? new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })
    : "";

const linkFields = (upload = false) => [
  { name: "title", label: "Title", type: "text", required: true, maxLength: 120 },
  {
    name: "href",
    label: "Link",
    type: "text",
    required: !upload, // manuals may start without a PDF
    maxLength: 2000,
    upload,
    help: upload
      ? "Upload a PDF, or paste a link to a document that lives elsewhere. Until one is added, this manual isn’t shown on the site."
      : "A full address (https://…) or a path on this site, such as /assets/pdfs/guide.pdf.",
  },
  { name: "icon", label: "Icon", type: "icon" },
  {
    name: "keywords",
    label: "Search keywords",
    type: "text",
    maxLength: 300,
    help: "Optional. Extra words that should find this item in search, for example “payslip leave”.",
  },
  { name: "enabled", label: "Show on the home page", type: "checkbox" },
];

export const RESOURCES = [
  {
    key: "quick-links",
    label: "Company systems",
    noun: "system",
    description: "The cards under “Company systems” on the home page.",
    sortable: true,
    enabledField: "enabled",
    hasIcon: true,
    defaults: { title: "", href: "", icon: "link", keywords: "", enabled: true },
    fields: linkFields(false),
    subtitle: (item) => item.href,
  },
  {
    key: "doc-tiles",
    label: "Manuals & resources",
    noun: "resource",
    description: "The cards under “Manuals & Resources” on the home page.",
    sortable: true,
    enabledField: "enabled",
    hasIcon: true,
    defaults: { title: "", href: "", icon: "doc", keywords: "", enabled: true },
    fields: linkFields(true),
    subtitle: (item) => item.href || "No PDF or link yet",
    meta: (item) => (item.href ? "" : "Not shown on the site yet"),
  },
  {
    key: "whats-new",
    label: "What’s new",
    noun: "announcement",
    description:
      "Announcements in the “What’s New” pop-up. New ones are dated now and open automatically for staff who haven’t seen them.",
    sortable: false,
    enabledField: "active",
    republish: true,
    republishLabel: "Show as new again (opens the pop-up for everyone and moves it to the top)",
    defaults: { title: "", body: "", url: "", active: true },
    fields: [
      { name: "title", label: "Title", type: "text", required: true, maxLength: 200 },
      { name: "body", label: "Message", type: "textarea", required: true, maxLength: 2000 },
      {
        name: "url",
        label: "Link",
        type: "text",
        maxLength: 2000,
        help: "Optional. Makes the title clickable.",
      },
      { name: "active", label: "Visible to staff", type: "checkbox" },
    ],
    subtitle: (item) => item.body,
    meta: (item) => formatDate(item.published_at),
  },
  {
    key: "news",
    label: "Latest news",
    noun: "news item",
    description: "Items in the “Latest news” section, newest first.",
    sortable: false,
    enabledField: "enabled",
    republish: true,
    republishLabel: "Move to the top as the newest item",
    defaults: { title: "", summary: "", url: "", enabled: true },
    fields: [
      { name: "title", label: "Title", type: "text", required: true, maxLength: 200 },
      { name: "summary", label: "Summary", type: "textarea", maxLength: 500 },
      {
        name: "url",
        label: "Link",
        type: "text",
        maxLength: 2000,
        help: "Optional. Makes the title clickable.",
      },
      { name: "enabled", label: "Show on the home page", type: "checkbox" },
    ],
    subtitle: (item) => item.summary || item.url || "",
    meta: (item) => formatDate(item.published_at),
  },
];
