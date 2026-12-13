import { randomUUID } from "node:crypto";
import type { PoolClient } from "pg";
import {
<<<<<<< HEAD
=======
  getQuestionTemplate,
>>>>>>> upstream/main
  ItemSchema,
  STANDARD_DECISIONS,
  type BriefItem,
  type DecisionCategory,
} from "@briefready/schema";
import { query, withTransaction } from "./pool";

export type AuditActor = "system" | "freelancer" | "client";
<<<<<<< HEAD
export type GuardrailRun = {
  attempts: number;
  quotesRejected: number;
  itemsRepaired: number;
  itemsDegraded: number;
  status: "success" | "degraded" | "failed";
};
=======
>>>>>>> upstream/main

export class VersionConflictError extends Error {
  constructor() {
    super("This item was changed by someone else. Reload and try again.");
    this.name = "VersionConflictError";
  }
}

export interface WorkspaceRecord {
  id: string;
  name: string;
  rawText: string;
  clientSlug: string;
  degradedMode: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface AuditEventRecord {
  id: string;
  workspaceId: string;
  itemId: string | null;
  actor: AuditActor;
  action: string;
  beforeState: unknown | null;
  afterState: unknown;
  createdAt: Date;
}

export interface WorkspaceWithDetails {
  workspace: WorkspaceRecord;
  items: BriefItem[];
  auditEvents: AuditEventRecord[];
<<<<<<< HEAD
  guardrailLog?: GuardrailRun;
=======
}

export type ClarifyQuestion = {
  itemId: string;
  category: DecisionCategory;
  label: string;
  question: string;
  priority: number;
  optionGuide: string[];
};

export type ClientAnswerInput = {
  itemId: string;
  value: string;
};

export type ClientAnswerSubmission = {
  resolvedItemIds: string[];
  unresolvedItemIds: string[];
};

export class ClientAnswerConflictError extends Error {
  constructor() {
    super(
      "This question is already resolved. Refresh the clarification page.",
    );
    this.name = "ClientAnswerConflictError";
  }
}

export class InvalidClientAnswerError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidClientAnswerError";
  }
>>>>>>> upstream/main
}

export interface CreateWorkspaceInput {
  name: string;
  rawText: string;
  editTokenHash: string;
  clientSlug: string;
  degradedMode?: boolean;
  items: BriefItem[];
<<<<<<< HEAD
  guardrailLog?: GuardrailRun;
=======
>>>>>>> upstream/main
}

export interface UpdateWorkspaceItemInput {
  workspaceId: string;
  itemId: string;
  bucket: BriefItem["bucket"];
  value: string | null;
  expectedVersion: number;
  actor: AuditActor;
  provenance: BriefItem["provenance"];
}

type WorkspaceRow = {
  id: string;
  name: string;
  raw_text: string;
  client_slug: string;
  degraded_mode: boolean;
  created_at: Date;
  updated_at: Date;
};

type ItemRow = {
  id: string;
  category: DecisionCategory;
  label: string;
  bucket: BriefItem["bucket"];
  value: string | null;
  quote: string | null;
  quote_start: number | null;
  quote_end: number | null;
  provenance: BriefItem["provenance"];
  degraded: boolean;
  version: number;
};

type AuditEventRow = {
  id: string;
  workspace_id: string;
  item_id: string | null;
  actor: AuditActor;
  action: string;
  before_state: unknown | null;
  after_state: unknown;
  created_at: Date;
};

<<<<<<< HEAD
=======
type ClarifyQuestionRow = {
  item_id: string;
  category: DecisionCategory;
  label: string;
  question_text: string;
  priority: number;
  option_guide: unknown;
};

type ClarifyItemRow = ItemRow & {
  workspace_id: string;
};

>>>>>>> upstream/main
function toItem(row: ItemRow): BriefItem {
  return {
    id: row.id,
    category: row.category,
    label: row.label,
    bucket: row.bucket,
    value: row.value,
    quote: row.quote,
    quoteStart: row.quote_start,
    quoteEnd: row.quote_end,
    provenance: row.provenance,
    degraded: row.degraded,
    version: row.version,
  };
}

function toWorkspace(row: WorkspaceRow): WorkspaceRecord {
  return {
    id: row.id,
    name: row.name,
    rawText: row.raw_text,
    clientSlug: row.client_slug,
    degradedMode: row.degraded_mode,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toAuditEvent(row: AuditEventRow): AuditEventRecord {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    itemId: row.item_id,
    actor: row.actor,
    action: row.action,
    beforeState: row.before_state,
    afterState: row.after_state,
    createdAt: row.created_at,
  };
}

function assertInitialItems(items: BriefItem[]): void {
  if (items.length !== STANDARD_DECISIONS.length) {
    throw new Error(
      `A new workspace needs exactly ${STANDARD_DECISIONS.length} items.`,
    );
  }

  const categories = new Set(items.map((item) => item.category));

  for (const category of STANDARD_DECISIONS) {
    if (!categories.has(category)) {
      throw new Error(`Missing standard decision: ${category}`);
    }
  }

  for (const item of items) {
    ItemSchema.parse(item);
  }
}

async function insertAuditEvent(
  client: PoolClient,
  input: {
    id?: string;
    workspaceId: string;
    itemId?: string | null;
    actor: AuditActor;
    action: string;
    beforeState?: unknown | null;
    afterState: unknown;
    createdAt?: Date;
  },
): Promise<AuditEventRecord> {
  const result = await client.query<AuditEventRow>(
    `
      INSERT INTO audit_events (
        id,
        workspace_id,
        item_id,
        actor,
        action,
        before_state,
        after_state,
        created_at
      )
      VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb, $8)
      RETURNING
        id,
        workspace_id,
        item_id,
        actor,
        action,
        before_state,
        after_state,
        created_at
    `,
    [
      input.id ?? randomUUID(),
      input.workspaceId,
      input.itemId ?? null,
      input.actor,
      input.action,
      input.beforeState ? JSON.stringify(input.beforeState) : null,
      JSON.stringify(input.afterState),
      input.createdAt ?? new Date(),
    ],
  );

  return toAuditEvent(result.rows[0]!);
}

<<<<<<< HEAD
async function insertGuardrailRun(
  client: PoolClient,
  workspaceId: string,
  run: GuardrailRun,
): Promise<void> {
  await client.query(
    `
      INSERT INTO analysis_runs (
        workspace_id,
        attempts,
        quotes_rejected,
        items_repaired,
        items_degraded,
        status
      )
      VALUES ($1, $2, $3, $4, $5, $6)
    `,
    [
      workspaceId,
      run.attempts,
      run.quotesRejected,
      run.itemsRepaired,
      run.itemsDegraded,
      run.status,
=======
function toOptionGuide(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter(
    (option): option is string => typeof option === "string",
  );
}

function isNotSureAnswer(value: string): boolean {
  const normalized = value
    .trim()
    .toLowerCase()
    .replace(/[.!?]+$/u, "");

  return [
    "not sure",
    "not sure yet",
    "i am not sure",
    "i'm not sure",
    "i am not sure yet",
    "i'm not sure yet",
    "unsure",
  ].includes(normalized);
}

async function upsertQuestion(
  client: PoolClient,
  workspaceId: string,
  item: Pick<BriefItem, "id" | "category">,
  resolved: boolean,
): Promise<void> {
  const template = getQuestionTemplate(item.category);

  await client.query(
    `
      INSERT INTO questions (
        workspace_id,
        item_id,
        question_text,
        priority,
        option_guide,
        resolved
      )
      VALUES ($1, $2, $3, $4, $5::jsonb, $6)
      ON CONFLICT (workspace_id, item_id)
      DO UPDATE SET
        question_text = EXCLUDED.question_text,
        priority = EXCLUDED.priority,
        option_guide = EXCLUDED.option_guide,
        resolved = EXCLUDED.resolved
    `,
    [
      workspaceId,
      item.id,
      template.question,
      template.priority,
      JSON.stringify(template.optionGuide),
      resolved,
    ],
  );
}

async function writeSnapshot(
  client: PoolClient,
  workspaceId: string,
  reason: string,
): Promise<void> {
  const itemsResult = await client.query<ItemRow>(
    `
      SELECT
        id,
        category,
        label,
        bucket,
        value,
        quote,
        quote_start,
        quote_end,
        provenance,
        degraded,
        version
      FROM workspace_items
      WHERE workspace_id = $1
      ORDER BY array_position($2::text[], category)
    `,
    [workspaceId, STANDARD_DECISIONS],
  );

  await client.query(
    `
      INSERT INTO snapshots (
        workspace_id,
        reason,
        content
      )
      VALUES ($1, $2, $3::jsonb)
    `,
    [
      workspaceId,
      reason,
      JSON.stringify({
        items: itemsResult.rows.map(toItem),
      }),
>>>>>>> upstream/main
    ],
  );
}

export async function createWorkspaceWithItems(
  input: CreateWorkspaceInput,
): Promise<WorkspaceWithDetails> {
  assertInitialItems(input.items);

  return withTransaction(async (client) => {
    const workspaceResult = await client.query<WorkspaceRow>(
      `
        INSERT INTO workspaces (
          name,
          raw_text,
          edit_token_hash,
          client_slug,
          degraded_mode
        )
        VALUES ($1, $2, $3, $4, $5)
        RETURNING
          id,
          name,
          raw_text,
          client_slug,
          degraded_mode,
          created_at,
          updated_at
      `,
      [
        input.name,
        input.rawText,
        input.editTokenHash,
        input.clientSlug,
        input.degradedMode ?? false,
      ],
    );

    const workspace = toWorkspace(workspaceResult.rows[0]!);
    const insertedItems: BriefItem[] = [];

    for (const item of input.items) {
      const itemId =
        item.id && item.id.trim().length > 0 ? item.id : randomUUID();

      const itemResult = await client.query<ItemRow>(
        `
          INSERT INTO workspace_items (
            id,
            workspace_id,
            category,
            label,
            bucket,
            value,
            quote,
            quote_start,
            quote_end,
            provenance,
            degraded,
            version
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
          RETURNING
            id,
            category,
            label,
            bucket,
            value,
            quote,
            quote_start,
            quote_end,
            provenance,
            degraded,
            version
        `,
        [
          itemId,
          workspace.id,
          item.category,
          item.label,
          item.bucket,
          item.value,
          item.quote,
          item.quoteStart,
          item.quoteEnd,
          item.provenance,
          item.degraded,
          item.version,
        ],
      );

      insertedItems.push(toItem(itemResult.rows[0]!));
    }

    const createdAuditEvent = await insertAuditEvent(client, {
      workspaceId: workspace.id,
      actor: "system",
      action: "workspace_created",
      afterState: {
        workspace,
        itemCount: insertedItems.length,
      },
    });

<<<<<<< HEAD
    if (input.guardrailLog) {
      await insertGuardrailRun(client, workspace.id, input.guardrailLog);
    }

=======
>>>>>>> upstream/main
    return {
      workspace,
      items: insertedItems,
      auditEvents: [createdAuditEvent],
<<<<<<< HEAD
      guardrailLog: input.guardrailLog,
=======
>>>>>>> upstream/main
    };
  });
}

export async function getWorkspaceById(
  workspaceId: string,
): Promise<WorkspaceWithDetails | null> {
  return withTransaction(async (client) => {
    const workspaceResult = await client.query<WorkspaceRow>(
      `
        SELECT
          id,
          name,
          raw_text,
          client_slug,
          degraded_mode,
          created_at,
          updated_at
        FROM workspaces
        WHERE id = $1
      `,
      [workspaceId],
    );

    if (!workspaceResult.rowCount) {
      return null;
    }

    const itemsResult = await client.query<ItemRow>(
      `
        SELECT
          id,
          category,
          label,
          bucket,
          value,
          quote,
          quote_start,
          quote_end,
          provenance,
          degraded,
          version
        FROM workspace_items
        WHERE workspace_id = $1
        ORDER BY array_position($2::text[], category)
      `,
      [workspaceId, STANDARD_DECISIONS],
    );

    const auditResult = await client.query<AuditEventRow>(
      `
        SELECT
          id,
          workspace_id,
          item_id,
          actor,
          action,
          before_state,
          after_state,
          created_at
        FROM audit_events
        WHERE workspace_id = $1
        ORDER BY created_at DESC
      `,
      [workspaceId],
    );

<<<<<<< HEAD
    const analysisResult = await client.query<{
      attempts: number;
      quotes_rejected: number;
      items_repaired: number;
      items_degraded: number;
      status: GuardrailRun["status"];
    }>(
      `
        SELECT attempts, quotes_rejected, items_repaired, items_degraded, status
        FROM analysis_runs
        WHERE workspace_id = $1
        ORDER BY created_at DESC
        LIMIT 1
      `,
      [workspaceId],
    );
    const latestRun = analysisResult.rows[0];

=======
>>>>>>> upstream/main
    return {
      workspace: toWorkspace(workspaceResult.rows[0]!),
      items: itemsResult.rows.map(toItem),
      auditEvents: auditResult.rows.map(toAuditEvent),
<<<<<<< HEAD
      guardrailLog: latestRun
        ? {
            attempts: latestRun.attempts,
            quotesRejected: latestRun.quotes_rejected,
            itemsRepaired: latestRun.items_repaired,
            itemsDegraded: latestRun.items_degraded,
            status: latestRun.status,
          }
        : undefined,
=======
>>>>>>> upstream/main
    };
  });
}

<<<<<<< HEAD
export async function renameWorkspace(
  workspaceId: string,
  name: string,
): Promise<WorkspaceRecord | null> {
  const result = await query<WorkspaceRow>(
    `
      UPDATE workspaces
      SET name = $2
      WHERE id = $1
      RETURNING
        id,
        name,
        raw_text,
        client_slug,
        degraded_mode,
        created_at,
        updated_at
    `,
    [workspaceId, name],
  );

  return result.rows[0] ? toWorkspace(result.rows[0]) : null;
}

=======
>>>>>>> upstream/main
export async function updateWorkspaceItem(
  input: UpdateWorkspaceItemInput,
): Promise<BriefItem> {
  return withTransaction(async (client) => {
    const currentResult = await client.query<ItemRow>(
      `
        SELECT
          id,
          category,
          label,
          bucket,
          value,
          quote,
          quote_start,
          quote_end,
          provenance,
          degraded,
          version
        FROM workspace_items
        WHERE id = $1 AND workspace_id = $2
        FOR UPDATE
      `,
      [input.itemId, input.workspaceId],
    );

    if (!currentResult.rowCount) {
      throw new Error("Workspace item not found.");
    }

    const beforeItem = toItem(currentResult.rows[0]!);

    if (beforeItem.version !== input.expectedVersion) {
      throw new VersionConflictError();
    }

    const normalizedValue =
      input.bucket === "confirmed" ? (input.value?.trim() ?? "") : null;

    if (input.bucket === "confirmed" && !normalizedValue) {
      throw new Error("Confirmed items require a non-empty value.");
    }

    const nextItem: BriefItem = {
      ...beforeItem,
      bucket: input.bucket,
      value: normalizedValue,
      quote: null,
      quoteStart: null,
      quoteEnd: null,
      provenance: input.provenance,
      degraded: false,
      version: beforeItem.version + 1,
    };

    ItemSchema.parse(nextItem);

    const updateResult = await client.query<ItemRow>(
      `
        UPDATE workspace_items
        SET
          bucket = $1,
          value = $2,
          quote = $3,
          quote_start = $4,
          quote_end = $5,
          provenance = $6,
          degraded = $7,
          version = $8
        WHERE id = $9 AND workspace_id = $10 AND version = $11
        RETURNING
          id,
          category,
          label,
          bucket,
          value,
          quote,
          quote_start,
          quote_end,
          provenance,
          degraded,
          version
      `,
      [
        nextItem.bucket,
        nextItem.value,
        nextItem.quote,
        nextItem.quoteStart,
        nextItem.quoteEnd,
        nextItem.provenance,
        nextItem.degraded,
        nextItem.version,
        input.itemId,
        input.workspaceId,
        input.expectedVersion,
      ],
    );

    if (!updateResult.rowCount) {
      throw new VersionConflictError();
    }

    const updatedItem = toItem(updateResult.rows[0]!);

<<<<<<< HEAD
    await client.query(
      "UPDATE workspaces SET updated_at = NOW() WHERE id = $1",
      [input.workspaceId],
    );

=======
>>>>>>> upstream/main
    await insertAuditEvent(client, {
      workspaceId: input.workspaceId,
      itemId: input.itemId,
      actor: input.actor,
      action: "item_updated",
      beforeState: beforeItem,
      afterState: updatedItem,
    });

    return updatedItem;
  });
}

<<<<<<< HEAD
=======

export async function getClarifyQuestionsBySlug(
  clientSlug: string,
): Promise<ClarifyQuestion[] | null> {
  return withTransaction(async (client) => {
    const workspaceResult = await client.query<{
      id: string;
    }>(
      `
        SELECT id
        FROM workspaces
        WHERE client_slug = $1
        FOR UPDATE
      `,
      [clientSlug],
    );

    if (!workspaceResult.rowCount) {
      return null;
    }

    const workspaceId = workspaceResult.rows[0]!.id;

    const unresolvedItemsResult = await client.query<
      Pick<BriefItem, "id" | "category" | "label">
    >(
      `
        SELECT
          id,
          category,
          label
        FROM workspace_items
        WHERE workspace_id = $1
          AND bucket <> 'confirmed'
        ORDER BY array_position($2::text[], category)
      `,
      [workspaceId, STANDARD_DECISIONS],
    );

    for (const item of unresolvedItemsResult.rows) {
      await upsertQuestion(client, workspaceId, item, false);
    }

    const questionsResult = await client.query<ClarifyQuestionRow>(
      `
        SELECT
          workspace_items.id AS item_id,
          workspace_items.category,
          workspace_items.label,
          questions.question_text,
          questions.priority,
          questions.option_guide
        FROM questions
        INNER JOIN workspace_items
          ON workspace_items.id = questions.item_id
        WHERE questions.workspace_id = $1
          AND questions.resolved = FALSE
          AND workspace_items.bucket <> 'confirmed'
        ORDER BY questions.priority ASC, workspace_items.category ASC
      `,
      [workspaceId],
    );

    return questionsResult.rows.map((row) => ({
      itemId: row.item_id,
      category: row.category,
      label: row.label,
      question: row.question_text,
      priority: row.priority,
      optionGuide: toOptionGuide(row.option_guide),
    }));
  });
}

export async function submitClientAnswersBySlug(
  clientSlug: string,
  answers: ClientAnswerInput[],
  options: {
    writeSnapshots: boolean;
  },
): Promise<ClientAnswerSubmission | null> {
  return withTransaction(async (client) => {
    const workspaceResult = await client.query<{
      id: string;
    }>(
      `
        SELECT id
        FROM workspaces
        WHERE client_slug = $1
        FOR UPDATE
      `,
      [clientSlug],
    );

    if (!workspaceResult.rowCount) {
      return null;
    }

    const workspaceId = workspaceResult.rows[0]!.id;
    const resolvedItemIds: string[] = [];
    const unresolvedItemIds: string[] = [];

    for (const answer of answers) {
      const currentResult = await client.query<ClarifyItemRow>(
        `
          SELECT
            id,
            workspace_id,
            category,
            label,
            bucket,
            value,
            quote,
            quote_start,
            quote_end,
            provenance,
            degraded,
            version
          FROM workspace_items
          WHERE id = $1
            AND workspace_id = $2
          FOR UPDATE
        `,
        [answer.itemId, workspaceId],
      );

      if (!currentResult.rowCount) {
        throw new InvalidClientAnswerError(
          "Each answer must reference an item in this workspace.",
        );
      }

      const beforeItem = toItem(currentResult.rows[0]!);

      if (beforeItem.bucket === "confirmed") {
        throw new ClientAnswerConflictError();
      }

      const normalizedAnswer = answer.value.trim();

      await client.query(
        `
          INSERT INTO client_responses (
            workspace_id,
            item_id,
            answer,
            submitted_at
          )
          VALUES ($1, $2, $3, NOW())
          ON CONFLICT (workspace_id, item_id)
          DO UPDATE SET
            answer = EXCLUDED.answer,
            submitted_at = EXCLUDED.submitted_at
        `,
        [workspaceId, answer.itemId, normalizedAnswer],
      );

      if (isNotSureAnswer(normalizedAnswer)) {
        await upsertQuestion(client, workspaceId, beforeItem, false);

        await insertAuditEvent(client, {
          workspaceId,
          itemId: beforeItem.id,
          actor: "client",
          action: "client_answer_unresolved",
          beforeState: {
            bucket: beforeItem.bucket,
            provenance: beforeItem.provenance,
            version: beforeItem.version,
          },
          afterState: {
            status: "unresolved",
          },
        });

        unresolvedItemIds.push(beforeItem.id);
        continue;
      }

      const nextItem: BriefItem = {
        ...beforeItem,
        bucket: "confirmed",
        value: normalizedAnswer,
        quote: null,
        quoteStart: null,
        quoteEnd: null,
        provenance: "client_form",
        degraded: false,
        version: beforeItem.version + 1,
      };

      ItemSchema.parse(nextItem);

      const updateResult = await client.query<ItemRow>(
        `
          UPDATE workspace_items
          SET
            bucket = $1,
            value = $2,
            quote = $3,
            quote_start = $4,
            quote_end = $5,
            provenance = $6,
            degraded = $7,
            version = $8
          WHERE id = $9
            AND workspace_id = $10
            AND version = $11
          RETURNING
            id,
            category,
            label,
            bucket,
            value,
            quote,
            quote_start,
            quote_end,
            provenance,
            degraded,
            version
        `,
        [
          nextItem.bucket,
          nextItem.value,
          nextItem.quote,
          nextItem.quoteStart,
          nextItem.quoteEnd,
          nextItem.provenance,
          nextItem.degraded,
          nextItem.version,
          nextItem.id,
          workspaceId,
          beforeItem.version,
        ],
      );

      if (!updateResult.rowCount) {
        throw new ClientAnswerConflictError();
      }

      await upsertQuestion(client, workspaceId, nextItem, true);

      await insertAuditEvent(client, {
        workspaceId,
        itemId: nextItem.id,
        actor: "client",
        action: "client_answer_resolved",
        beforeState: beforeItem,
        afterState: toItem(updateResult.rows[0]!),
      });

      resolvedItemIds.push(nextItem.id);
    }

    if (options.writeSnapshots) {
      await writeSnapshot(
        client,
        workspaceId,
        "client_answers_submitted",
      );
    }

    return {
      resolvedItemIds,
      unresolvedItemIds,
    };
  });
}

export async function renameWorkspace(
  workspaceId: string,
  name: string,
): Promise<WorkspaceRecord | null> {
  return withTransaction(async (client) => {
    const beforeResult = await client.query<WorkspaceRow>(
      `
        SELECT
          id,
          name,
          raw_text,
          client_slug,
          degraded_mode,
          created_at,
          updated_at
        FROM workspaces
        WHERE id = $1
        FOR UPDATE
      `,
      [workspaceId],
    );

    if (!beforeResult.rowCount) {
      return null;
    }

    const beforeWorkspace = toWorkspace(beforeResult.rows[0]!);

    const updateResult = await client.query<WorkspaceRow>(
      `
        UPDATE workspaces
        SET
          name = $2,
          updated_at = NOW()
        WHERE id = $1
        RETURNING
          id,
          name,
          raw_text,
          client_slug,
          degraded_mode,
          created_at,
          updated_at
      `,
      [workspaceId, name],
    );

    const workspace = toWorkspace(updateResult.rows[0]!);

    await insertAuditEvent(client, {
      workspaceId,
      actor: "freelancer",
      action: "workspace_renamed",
      beforeState: {
        name: beforeWorkspace.name,
      },
      afterState: {
        name: workspace.name,
      },
    });

    return workspace;
  });
}

>>>>>>> upstream/main
export async function deleteWorkspace(workspaceId: string): Promise<boolean> {
  const result = await query(
    `
      DELETE FROM workspaces
      WHERE id = $1
    `,
    [workspaceId],
  );

  return (result.rowCount ?? 0) > 0;
}

<<<<<<< HEAD
export async function deleteExpiredWorkspaces(): Promise<number> {
  const result = await query(
    `
      DELETE FROM workspaces
      WHERE created_at < NOW() - INTERVAL '30 days'
    `,
  );

  return result.rowCount ?? 0;
}

=======
>>>>>>> upstream/main
export async function getWorkspaceEditTokenHash(
  workspaceId: string,
): Promise<string | null> {
  const result = await query<{ edit_token_hash: string }>(
    `
      SELECT edit_token_hash
      FROM workspaces
      WHERE id = $1
    `,
    [workspaceId],
  );

  return result.rows[0]?.edit_token_hash ?? null;
}

export async function replaceWorkspaceSourceTextItems(
  workspaceId: string,
  items: BriefItem[],
  degradedMode: boolean,
<<<<<<< HEAD
  guardrailLog?: GuardrailRun,
=======
>>>>>>> upstream/main
): Promise<WorkspaceWithDetails | null> {
  assertInitialItems(items);

  return withTransaction(async (client) => {
    const workspaceResult = await client.query<WorkspaceRow>(
      `
        UPDATE workspaces
        SET degraded_mode = $2
        WHERE id = $1
        RETURNING
          id,
          name,
          raw_text,
          client_slug,
          degraded_mode,
          created_at,
          updated_at
      `,
      [workspaceId, degradedMode],
    );

    if (!workspaceResult.rowCount) {
      return null;
    }

    await client.query(
      `
        DELETE FROM workspace_items
        WHERE workspace_id = $1
          AND provenance = 'source_text'
      `,
      [workspaceId],
    );

    const insertedItems: BriefItem[] = [];

    for (const item of items) {
      const result = await client.query<ItemRow>(
        `
          INSERT INTO workspace_items (
            id,
            workspace_id,
            category,
            label,
            bucket,
            value,
            quote,
            quote_start,
            quote_end,
            provenance,
            degraded,
            version
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
          RETURNING
            id,
            category,
            label,
            bucket,
            value,
            quote,
            quote_start,
            quote_end,
            provenance,
            degraded,
            version
        `,
        [
          item.id,
          workspaceId,
          item.category,
          item.label,
          item.bucket,
          item.value,
          item.quote,
          item.quoteStart,
          item.quoteEnd,
          item.provenance,
          item.degraded,
          item.version,
        ],
      );

      insertedItems.push(toItem(result.rows[0]!));
    }

    await insertAuditEvent(client, {
      workspaceId,
      actor: "system",
      action: "workspace_reanalyzed",
      afterState: {
        itemCount: insertedItems.length,
        degradedMode,
      },
    });

<<<<<<< HEAD
    if (guardrailLog) {
      await insertGuardrailRun(client, workspaceId, guardrailLog);
    }

=======
>>>>>>> upstream/main
    return {
      workspace: toWorkspace(workspaceResult.rows[0]!),
      items: insertedItems,
      auditEvents: [],
<<<<<<< HEAD
      guardrailLog,
=======
>>>>>>> upstream/main
    };
  });
}
