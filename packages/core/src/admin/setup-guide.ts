import { blocks, elements } from "@emdash-cms/blocks/server";

const PUBLISHER_DID = "did:plc:ldzgvxqlbij5imfwfhbsxyou";
const PUBLISHER_HANDLE = "alexasomba.bsky.social";
const REPOSITORY = "https://github.com/emdashJetpack/emdashjetpack";

const ADD_ONS = [
  {
    name: "CRM",
    slug: "emdashjetpack-crm",
    setup:
      "Receive and manage leads. Review CRM settings, then add the Astro lead form to pages that should accept leads.",
  },
  {
    name: "Scoped Link Monitor",
    slug: "emdashjetpack-link-monitor-scoped",
    setup:
      "Check links to declared hosts. Review the allowed hosts before you install, then open the report and queue an initial scan.",
  },
  {
    name: "Link Monitor",
    slug: "emdashjetpack-link-monitor",
    setup:
      "Check links across external hosts. Review the broader network permission, then open the report and queue an initial scan. Choose one Link Monitor variant.",
  },
  {
    name: "Social",
    slug: "emdashjetpack-social",
    setup:
      "Queue published content for social destinations. Configure a destination in Social settings and verify delivery with a test post.",
  },
  {
    name: "Newsletter",
    slug: "emdashjetpack-newsletter",
    setup:
      "Collect subscriptions and send digests. Set up EmDash email, add the signup form and confirmation page, then test a subscription.",
    issue: 18,
  },
  {
    name: "Memberships",
    slug: "emdashjetpack-memberships",
    setup:
      "Verify subscription access. Set up a compatible DashCommerce installation, then add the membership exchange route and gate the protected page.",
    issue: 21,
  },
  {
    name: "AI",
    slug: "emdashjetpack-ai",
    setup:
      "Create translated drafts from the editor. Configure the provider and credentials, then review a test draft before publishing.",
    issue: 24,
  },
];

export function setupGuide(siteOrigin: string) {
  return [
    blocks.header("Jetpack Setup"),
    blocks.section(
      "Start in a saved post and open Internal link suggestions. Posts with shared tags give Jetpack destinations to suggest.",
    ),
    blocks.section(
      "Add the Astro companion to your theme to record pageviews or display related posts. The setup instructions cover both Core install paths.",
      {
        accessory: elements.link("Astro setup", {
          kind: "external",
          url: `${REPOSITORY}/tree/main/packages/astro#setup`,
        }),
      },
    ),
    blocks.header("Add-ons"),
    ...ADD_ONS.map(({ name, slug, setup, issue }) => {
      const url = issue
        ? `${REPOSITORY}/issues/${issue}`
        : new URL(
            `/_emdash/admin/plugins/registry/${encodeURIComponent(PUBLISHER_DID)}/${slug}`,
            siteOrigin,
          ).href;
      const status = issue
        ? "Public release pending."
        : `Registry name @${PUBLISHER_HANDLE}/${slug}.`;
      return blocks.section(`**${name}** · ${status}\n\n${setup}`, {
        accessory: elements.link(issue ? `Track ${name}` : `Open ${name} in Registry`, {
          kind: "external",
          url,
        }),
      });
    }),
    blocks.divider(),
  ];
}
