import { blocks, elements } from "@emdash-cms/blocks/server";

const PUBLISHER_DID = "did:plc:ldzgvxqlbij5imfwfhbsxyou";
const PUBLISHER_HANDLE = "alexasomba.bsky.social";
const REPOSITORY = "https://github.com/emdashJetpack/emdashjetpack";

const ADD_ONS = [
  {
    name: "CRM",
    package: "crm",
    setup:
      "Install @emdashjetpack/astro, add LeadCaptureForm.astro to a page, and submit a test lead.",
  },
  {
    name: "Link Monitor",
    package: "link-monitor",
    npmGuide: "packages/link-monitor/README.md#configure-an-npm-installation",
    setup:
      "Set the allowed hosts and build the custom sandbox entry. Register the descriptor with the generated entrypoint and the same allowedHosts list. Include your publication hostname to check relative links.",
  },
  {
    name: "Link Monitor Unrestricted",
    package: "link-monitor-unrestricted",
    setup:
      "Review unrestricted outbound network access. Publish a post with links, then open Link Monitor to review the results after the scheduled checks run.",
  },
  {
    name: "Social",
    package: "social",
    setup:
      "In Social, enable delivery and add a named HTTPS webhook. Publish a test post and check Recent deliveries after the scheduler runs.",
  },
  {
    name: "Newsletter",
    package: "newsletter",
    setup:
      "Set up EmDash email and add NewsletterForm.astro from the Astro companion. Register @emdashjetpack/astro/integration in Astro’s integrations array, then test signup and confirmation.",
    issue: 18,
  },
  {
    name: "Memberships",
    package: "memberships",
    setup:
      "Set up a compatible DashCommerce subscription provider on the same site. Register @emdashjetpack/astro/integration-membership in Astro’s integrations array and wrap protected content with PaywallGate.astro. Test with a subscription token.",
    issue: 21,
  },
  {
    name: "AI",
    package: "ai",
    setup:
      "In Editorial AI, enable translation and choose a provider and configured target locale. Set the provider credentials in the plugin’s secret settings, then use Create translated draft on a saved entry.",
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
      "Run npm install @emdashjetpack/astro to add the site components and integrations for Core, CRM, Newsletter, and Memberships.",
      {
        accessory: elements.link("Astro setup", {
          kind: "external",
          url: `${REPOSITORY}/tree/main/packages/astro#setup`,
        }),
      },
    ),
    blocks.header("Install add-ons from npm"),
    blocks.section(
      "Run the selected command in your Astro project. Add the package’s default descriptor to sandboxed in your existing EmDash integration in astro.config.mjs. Restart or redeploy and check that it is active in Plugins. Use one installation method per add-on and choose one Link Monitor variant.",
      {
        accessory: elements.link("npm setup guide", {
          kind: "external",
          url: `${REPOSITORY}/blob/main/README.md#install-add-ons-from-npm`,
        }),
      },
    ),
    ...ADD_ONS.flatMap(({ name, package: packageName, setup, issue, npmGuide }) => {
      const slug = `emdashjetpack-${packageName}`;
      const url = issue
        ? `${REPOSITORY}/issues/${issue}`
        : new URL(
            `/_emdash/admin/plugins/registry/${encodeURIComponent(PUBLISHER_DID)}/${slug}`,
            siteOrigin,
          ).href;
      const status = issue
        ? "EmDash Registry release pending."
        : `EmDash Registry name @${PUBLISHER_HANDLE}/${slug}.`;
      const addOn = blocks.section(
        `${name}\n\nnpm install @emdashjetpack/${packageName}\n\n${setup}\n\n${status}`,
        {
          accessory: elements.link(issue ? `Track ${name}` : `Open ${name} in Registry`, {
            kind: "external",
            url,
          }),
        },
      );
      if (!npmGuide) return [addOn];
      return [
        addOn,
        blocks.actions([
          elements.link("Configure the allowlisted npm install", {
            kind: "external",
            url: `${REPOSITORY}/blob/main/${npmGuide}`,
          }),
        ]),
      ];
    }),
    blocks.divider(),
  ];
}
