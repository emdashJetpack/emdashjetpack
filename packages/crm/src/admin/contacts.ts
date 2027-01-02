import {
  crmInputMap,
  crmNormalizedEmail,
  crmText,
  safeParseCrm,
} from "../../../shared/src/crm-validation.js";
import type { CrmInputMap } from "../../../shared/src/crm-validation.js";
import {
  recordRow,
  recordButton,
  textEntry,
  field,
  form,
  blocks,
  elements,
  buttonRow,
  contextResponse,
} from "./block-kit.js";
import type { Block, BlockResponse } from "@emdash-cms/blocks/server";
import { CRM_FILE_JSON_BYTES } from "../../../astro/src/crm-file-types.js";
import { wordpressDetailsAction } from "../wordpress-billing-details.js";
import { wordpressBillingAction } from "../wordpress-billing-import.js";
import { pluginRoute } from "emdash/plugin";
import type { PluginContext } from "emdash/plugin";

import {
  CrmActivitySelectionSchema,
  CrmAdminActionSchema,
  CrmContactFieldsSchema,
  CrmContactFilterSchema,
  CrmContactRecordSchema,
} from "../../../shared/src/crm-contacts.js";
import type { CrmContactFilter, CrmContactRecord } from "../../../shared/src/crm-contacts.js";
import { changePortalAccount, portalAccountBlocks } from "./portal-account.js";
import { STAFF_BILLING_PDF_HEADER, staffWorkspaceBase } from "../billing-export.js";
import { billingAction } from "./billing.js";
import { transactionAction } from "./transactions.js";
import { billingDeliveryAction } from "./billing-delivery.js";
import { commerceContactAction } from "./commerce.js";
import { assignCompany, companies, companyAction, pickCompany } from "./companies.js";
import { feedback, recordEdit, staffFilesLink } from "./records.js";
import { segmentAction } from "./segments.js";
import { taskAction } from "./tasks.js";
import { CRM_ADMIN_ROLE } from "../tasks.js";
import {
  aliasOwner,
  contactByEmail,
  contacts,
  createContact,
  newManagedContact,
  stageOptions,
} from "../contacts.js";
import { crmSelection } from "../../../shared/src/crm-workspace.js";
import { importWordPressContacts, readWordPressContacts } from "../wordpress-import.js";

const PAGE_SIZE = 15;
const TIMELINE_PAGE_SIZE = 15;

function stageLabel(value: CrmContactRecord["stage"]) {
  return stageOptions.find((stage) => stage.value === value)?.label ?? value;
}

async function listContacts(
  ctx: PluginContext,
  input: CrmContactFilter = { stage: "", email: "" },
) {
  const alias = input.email && !input.cursor && (await aliasOwner(ctx, input.email));
  const match =
    alias &&
    !(await contactByEmail(contacts(ctx), input.email)) &&
    (await contacts(ctx).get(alias));
  if (
    match &&
    alias &&
    (!input.stage || CrmContactRecordSchema.parse(match).stage === input.stage)
  ) {
    return showContact(ctx, alias);
  }
  const { items, cursor } = await contacts(ctx).query({
    where: {
      ...(input.stage && { stage: input.stage }),
      ...(input.email && { email: { startsWith: input.email } }),
    },
    orderBy: { email: "asc" },
    ...(input.cursor && { cursor: input.cursor }),
    limit: PAGE_SIZE,
  });
  const response: Array<Block> = [
    blocks.header("CRM contacts"),
    blocks.actions([
      elements.button("new", "Add contact", { style: "primary" }),
      elements.button("import", "Import contacts"),
    ]),
    form(
      "filter",
      "Filter contacts",
      [
        elements.textInput("email", "Email prefix or alias", { initialValue: input.email }),
        elements.select("stage", "Stage", [field("All stages", ""), ...stageOptions], {
          initialValue: input.stage,
        }),
      ],
      "contact-filters",
    ),
  ];
  for (const { id, data } of items) {
    const contact = CrmContactRecordSchema.parse(data);
    const title = contact.name ? `${contact.name} · ${contact.email}` : contact.email;
    response.push(
      blocks.section(`${title} · ${stageLabel(contact.stage)}`, {
        accessory: recordButton("open", "View contact", id),
      }),
    );
  }
  if (items.length === 0) {
    response.push(blocks.context("No contacts found."));
  }
  const navigation = [];
  if (input.cursor) {
    navigation.push(
      elements.button("page", "First page", { value: { ...input, cursor: undefined } }),
    );
  }
  if (cursor) {
    navigation.push(elements.button("page", "Next page", { value: { ...input, cursor } }));
  }
  if (navigation.length) {
    response.push(blocks.actions(navigation));
  }
  return { blocks: response };
}

async function fieldDefinitions(ctx: PluginContext) {
  const setting = await ctx.settings.get<string>("contactFields");
  const matches = (setting ?? "").matchAll(/^([a-z][a-z0-9_-]{0,31})=(.{1,60})$/gm);
  return new Map(
    Array.from(matches, ([, key, label]) => [`field_${key}`, label ?? ""] as const).slice(0, 10),
  );
}

const fieldText = crmText(500);

async function customFields(ctx: PluginContext, values: CrmInputMap, existing?: CrmInputMap) {
  const custom = { ...existing };
  for (const key of (await fieldDefinitions(ctx)).keys()) {
    if (values[key] === undefined) {
      continue;
    }
    const parsed = safeParseCrm(fieldText, values[key]);
    if (!parsed.success) {
      return;
    }
    custom[key] = parsed.data;
  }
  return custom;
}

async function contactForm(ctx: PluginContext, id: string, record?: CrmContactRecord) {
  return form(id, record ? "Save contact" : "Create contact", [
    textEntry("email", "Email", record?.email),
    textEntry("name", "Name", record?.name),
    elements.select("stage", "Stage", stageOptions, { initialValue: record?.stage ?? "lead" }),
    textEntry("tags", "Tags (separate with |)", record?.tags.join(" | ")),
    elements.textInput("note", "Add a note", { multiline: true }),
    ...Array.from(await fieldDefinitions(ctx), ([key, label]) => {
      const value = record?.customFields?.[key];
      return elements.textInput(key, label, {
        initialValue: typeof value === "string" ? value : "",
      });
    }),
  ]);
}

async function aliasForm(ctx: PluginContext, id: string) {
  const items =
    (await ctx.storage.contact_aliases?.query({ where: { id }, limit: 50 }))?.items ?? [];
  return [
    ...(items.length ? [blocks.context(items.map(({ id }) => id).join(", "))] : []),
    form(`alias:${id}`, "Save alias", [
      elements.textInput("email", "Alias email"),
      elements.toggle("remove", "Remove alias"),
    ]),
  ];
}

async function saveAlias(ctx: PluginContext, id: string, values: CrmInputMap) {
  const email = safeParseCrm(crmNormalizedEmail, values.email).data;
  const aliases = ctx.storage.contact_aliases;
  if (!email || !aliases || !(await contacts(ctx).exists(id))) {
    return false;
  }
  if (values.remove === true) {
    const stored = await aliases.getVersioned(email);
    return (
      stored &&
      safeParseCrm(crmSelection, stored.value).data?.id === id &&
      (await aliases.compareAndDelete(email, stored.revision)).applied
    );
  }
  return (
    !(await contactByEmail(contacts(ctx), email)) &&
    (await aliases.count({ id })) < 50 &&
    (await aliases.compareAndSet(email, null, { id })).applied
  );
}

const backToContacts = () => buttonRow("list", "Contacts");

async function showContact(
  ctx: PluginContext,
  id: string,
  before?: number,
  staffBase?: string,
): Promise<BlockResponse> {
  const stored = await contacts(ctx).getVersioned(id);
  if (!stored) {
    return feedback(await listContacts(ctx), "error", "Contact missing.");
  }
  const contact = CrmContactRecordSchema.parse(stored.value);
  const company = contact.companyId ? await companies(ctx).get(contact.companyId) : null;
  const end = Math.min(before ?? contact.timeline.length, contact.timeline.length);
  const start = Math.max(0, end - TIMELINE_PAGE_SIZE);
  const eventLabels = {
    created: "Created",
    form_submit: "Form submission",
    stage_change: "Stage change",
    note: "Note",
    newsletter_optin: "Newsletter opt-in",
  };
  return {
    blocks: [
      backToContacts(),
      blocks.header(contact.name?.slice(0, 120) || "Contact details"),
      blocks.context(`Source: ${contact.source || "Unknown"}`),
      await contactForm(ctx, `save:${id}:${stored.revision}`, contact),
      ...(await aliasForm(ctx, id)),
      recordRow("export", "Export JSON", id),
      blocks.actions([
        recordButton("commerce-orders", "DashCommerce orders", id),
        elements.button("task-list", "Contact tasks", { value: { contactId: id } }),
        elements.button("billing-list", "Billing documents", { value: { contactId: id } }),
        elements.button("transactions-list", "Transactions", { value: { contactId: id } }),
        ...staffFilesLink(staffBase, "contact", id),
        recordButton("company-contact-links", "Company relationships", id),
        elements.button(
          "company-picker",
          company ? "Change primary company" : "Assign primary company",
          {
            value: { id },
          },
        ),
        ...(company && contact.companyId
          ? [recordButton("company-open", company.name, contact.companyId)]
          : []),
      ]),
      ...(await portalAccountBlocks(ctx, contact, { id, revision: stored.revision })),
      blocks.header("Activity"),
      ...contact.timeline
        .slice(start, end)
        .reverse()
        .map(({ at, summary, type }) =>
          blocks.fields([
            { label: eventLabels[type], value: summary },
            field("Recorded at (UTC)", at),
          ]),
        ),
      ...(contact.timeline.length ? [] : [blocks.context("No activity.")]),
      ...(start
        ? [
            buttonRow("open", "Older activity", {
              value: { id, before: start },
            }),
          ]
        : []),
      ...(before === undefined ? [] : [recordRow("open", "Latest activity", id)]),
    ],
  };
}

async function newContactPage(ctx: PluginContext): Promise<BlockResponse> {
  return {
    blocks: [backToContacts(), blocks.header("Add contact"), await contactForm(ctx, "create")],
  };
}

function importPage(messages: Array<string> = []): BlockResponse {
  return {
    blocks: [
      backToContacts(),
      blocks.header("Import contacts"),
      blocks.context("Paste CSV or JSON."),
      ...messages.map((text) => blocks.banner({ variant: "alert", description: text })),
      form(
        "import",
        "Import contacts",
        [elements.textInput("csv", "CSV or JSON", { multiline: true })],
        "wordpress-import",
      ),
    ],
  };
}

function portableContact(input: string) {
  try {
    const parsed = safeParseCrm(
      crmInputMap,
      new TextEncoder().encode(input).length <= 49_152 && JSON.parse(input),
    );
    if (parsed.data?.version === 1) {
      const { email, name, stage, tags, customFields } = parsed.data;
      const now = new Date().toISOString();
      return CrmContactRecordSchema.safeParse({
        email: safeParseCrm(crmNormalizedEmail, email).data,
        name,
        nameManaged: true,
        stage,
        tags,
        customFields,
        source: "contact-import",
        createdAt: now,
        updatedAt: now,
      }).data;
    }
  } catch {
    return;
  }
}

async function addContact(
  ctx: PluginContext,
  values: CrmInputMap,
  staffBase?: string,
): Promise<BlockResponse> {
  const parsed = CrmContactFieldsSchema.safeParse(values);
  const custom = await customFields(ctx, values);
  if (!parsed.success || !custom) {
    return feedback(await newContactPage(ctx), "error", "Check fields.");
  }
  const id = await createContact(ctx, {
    ...newManagedContact(parsed.data, "manual"),
    customFields: custom,
  });
  if (!id) {
    return feedback(await newContactPage(ctx), "error", "Email already in use.");
  }
  return feedback(await showContact(ctx, id, undefined, staffBase), "success", "Contact created.");
}

async function saveContact(
  ctx: PluginContext,
  id: string,
  revision: string,
  values: CrmInputMap,
  staffBase?: string,
): Promise<BlockResponse> {
  const collection = contacts(ctx);
  const stored = await collection.getVersioned(id);
  const current = () => showContact(ctx, id, undefined, staffBase);
  const changed = async () => feedback(await current(), "error", "Contact changed. Try again.");
  if (stored?.revision !== revision) {
    return changed();
  }

  const contact = CrmContactRecordSchema.parse(stored.value);
  const tagsUnchanged = values.tags === contact.tags.join(" | ");
  const parsed = CrmContactFieldsSchema.safeParse({
    ...values,
    tags: tagsUnchanged ? "" : values.tags,
  });
  const custom = await customFields(ctx, values, contact.customFields);
  if (!parsed.success || !custom) {
    return feedback(await current(), "error", "Check fields.");
  }

  const { note, ...fields } = parsed.data;
  if (fields.email !== contact.email && (await aliasOwner(ctx, fields.email))) {
    return feedback(await current(), "error", "Email already in use.");
  }
  const now = new Date().toISOString();
  const timeline = [...contact.timeline];
  if (fields.stage !== contact.stage) {
    timeline.push({
      at: now,
      type: "stage_change",
      summary: `${stageLabel(contact.stage)} → ${stageLabel(fields.stage)}`,
    });
  }
  if (note) {
    timeline.push({ at: now, type: "note", summary: note });
  }
  try {
    const saved = await collection.compareAndSet(id, revision, {
      ...contact,
      ...fields,
      name: fields.name || undefined,
      customFields: custom,
      nameManaged: true,
      portalUserId: fields.email === contact.email ? contact.portalUserId : undefined,
      portalCompanyIds: fields.email === contact.email ? contact.portalCompanyIds : undefined,
      stageManaged: contact.stageManaged || fields.stage !== contact.stage,
      tags: tagsUnchanged ? contact.tags : fields.tags,
      updatedAt: now,
      timeline,
    });
    if (!saved.applied) {
      return await changed();
    }
  } catch (error_) {
    const existing = await contactByEmail(collection, fields.email);
    if (!existing || existing.id === id) {
      throw error_;
    }
    return feedback(await current(), "error", "Email already in use.");
  }
  return feedback(await current(), "success", "Contact saved.");
}

export const adminRoute = pluginRoute({
  methods: ["POST"],
  permission: "plugins:manage",
  request: { body: "json", maxBytes: CRM_FILE_JSON_BYTES, headers: [STAFF_BILLING_PDF_HEADER] },
  handler: async ({ input, request, user }, ctx): Promise<BlockResponse> => {
    const interaction = CrmAdminActionSchema.safeParse(input);
    if (!interaction.success) {
      return listContacts(ctx);
    }
    const action = interaction.data;
    const staffBase =
      user && user.role >= CRM_ADMIN_ROLE ? staffWorkspaceBase(request, ctx.plugin.id) : undefined;
    if (action.type !== "page_load" && action.action_id.startsWith("portal-company-")) {
      if (!user || user.role < CRM_ADMIN_ROLE) {
        return contextResponse("Company portal access requires a CRM administrator.");
      }
      if (action.type === "form_submit" && action.action_id.startsWith("portal-company-find:")) {
        return pickCompany(
          ctx,
          {
            search: action.values.search,
            id: action.action_id.slice("portal-company-find:".length),
          },
          true,
        );
      }
      if (action.type === "block_action") {
        if (action.action_id === "portal-company-picker") {
          return pickCompany(ctx, action.value, true);
        }
        if (
          action.action_id === "portal-company-link" ||
          action.action_id === "portal-company-unlink"
        ) {
          const result = await changePortalAccount(ctx, action.action_id, action.value);
          if (result) {
            return feedback(
              await pickCompany(ctx, action.value, true),
              result.type,
              result.message,
            );
          }
        }
      }
      return listContacts(ctx);
    }
    if (action.type === "block_action" && action.action_id === "company-assign") {
      const result = await assignCompany(ctx, action.value);
      if (result) {
        return feedback(
          await showContact(ctx, result.id, undefined, staffBase),
          result.applied ? "success" : "error",
          result.message,
        );
      }
      return listContacts(ctx);
    }
    const related =
      (await companyAction(ctx, action, staffBase)) ??
      (await segmentAction(ctx, action)) ??
      (await taskAction(ctx, action, user?.email)) ??
      (await billingDeliveryAction(ctx, action, user)) ??
      (await transactionAction(ctx, action, user)) ??
      (await wordpressBillingAction(ctx, action, user)) ??
      (await wordpressDetailsAction(ctx, action, user, staffBase)) ??
      (await billingAction(ctx, action, {
        staffId: user?.id,
        staffBase,
      }));
    if (related) {
      return related;
    }
    if (action.type === "block_action") {
      if (action.action_id === "commerce-orders" || action.action_id === "commerce-order") {
        return commerceContactAction(ctx, action.action_id, action.value);
      }
      if (action.action_id === "portal-link" || action.action_id === "portal-unlink") {
        const result = await changePortalAccount(ctx, action.action_id, action.value);
        if (!result) {
          return listContacts(ctx);
        }
        return feedback(
          await showContact(ctx, result.id, undefined, staffBase),
          result.type,
          result.message,
        );
      }
      if (action.action_id === "new") {
        return newContactPage(ctx);
      }
      if (action.action_id === "import") {
        return importPage();
      }
      if (action.action_id === "open" || action.action_id === "export") {
        const selection = CrmActivitySelectionSchema.safeParse(action.value);
        if (selection.success) {
          const { id, before } = selection.data;
          if (action.action_id === "export") {
            const record = await contacts(ctx).get(id);
            if (record) {
              const { email, name, stage, tags, customFields } =
                CrmContactRecordSchema.parse(record);
              const code = JSON.stringify({ version: 1, email, name, stage, tags, customFields });
              return {
                blocks: [
                  recordRow("open", "Contact details", id),
                  new TextEncoder().encode(code).length <= 49_152
                    ? blocks.code({ code })
                    : blocks.context("Profile exceeds 48 KiB."),
                ],
              };
            }
          }
          return showContact(ctx, id, before, staffBase);
        }
      }
      if (action.action_id === "page") {
        const filter = CrmContactFilterSchema.safeParse(action.value);
        if (filter.success) {
          return listContacts(ctx, filter.data);
        }
      }
    }
    if (action.type === "form_submit") {
      if (action.action_id === "filter") {
        const filter = CrmContactFilterSchema.safeParse(action.values);
        if (filter.success) {
          return listContacts(ctx, { ...filter.data, cursor: undefined });
        }
      }
      if (action.action_id === "create") {
        return addContact(ctx, action.values, staffBase);
      }
      if (action.action_id === "import") {
        const input = action.values.csv;
        if (typeof input === "string" && input.trimStart().startsWith("{")) {
          const record = portableContact(input);
          const id = record && (await createContact(ctx, record));
          return id
            ? feedback(
                await showContact(ctx, id, undefined, staffBase),
                "success",
                "Contact imported.",
              )
            : feedback(importPage(), "error", "Invalid or duplicate contact.");
        }
        const { errors, records } = readWordPressContacts(input);
        if (errors.length) {
          return importPage(errors);
        }
        const { created, skipped } = await importWordPressContacts(ctx, records);
        return {
          ...(await listContacts(ctx)),
          toast: {
            type: "success",
            message: `Imported: ${created}. Existing contacts skipped: ${skipped}.`,
          },
        };
      }
      const aliasId = /^alias:([a-f0-9]{32})$/.exec(action.action_id)?.[1];
      if (aliasId) {
        const saved = await saveAlias(ctx, aliasId, action.values);
        return feedback(
          await showContact(ctx, aliasId, undefined, staffBase),
          saved ? "success" : "error",
          saved ? "Alias saved." : "Alias unavailable.",
        );
      }
      const edit = recordEdit(action.action_id, "save");
      if (edit) {
        return saveContact(ctx, edit.id, edit.revision, action.values, staffBase);
      }
    }
    return listContacts(ctx);
  },
});
