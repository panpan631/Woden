/**
 * AI Conversation Repository — persists AI conversations and messages
 * using SQLite. Each conversation belongs to a workspace (or global if workspaceId is null).
 *
 * Phase 2-D-1: Conversation Persistence
 * Phase 2-D-2: Token and Cost Tracking (usage columns, aggregate queries)
 */

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import initSqlJs, {
  type Database,
  type SqlJsStatic,
  type SqlValue,
} from "sql.js";
import type {
  AIConversation,
  AIConversationMessage,
  ConversationUsageSummary,
} from "../shared/types";

// ── Row types ─────────────────────────────────────────────────────────────────

interface ConversationRow {
  id: string;
  workspaceId: number | null;
  title: string;
  model: string;
  createdAt: string;
  updatedAt: string;
  lastOpenedAt: string;
  isPinned: number;
  totalPromptTokens: number;
  totalCompletionTokens: number;
  totalTokens: number;
  totalCostUsd: number;
}

interface MessageRow {
  id: string;
  conversationId: string;
  role: string;
  content: string;
  createdAt: string;
  promptTokens: number | null;
  completionTokens: number | null;
  totalTokens: number | null;
  estimatedCostUsd: number | null;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

let sqlRuntime: Promise<SqlJsStatic> | null = null;

function defaultWasmPath(file: string): string {
  return path.join(process.cwd(), "node_modules", "sql.js", "dist", file);
}

function getSqlRuntime(wasmPath?: string): Promise<SqlJsStatic> {
  if (!sqlRuntime) {
    sqlRuntime = initSqlJs({
      locateFile: (file) => wasmPath ?? defaultWasmPath(file),
    });
  }
  return sqlRuntime as Promise<SqlJsStatic>;
}

function rowToConversation(row: ConversationRow): AIConversation {
  return {
    id: row.id,
    workspaceId: row.workspaceId ?? null,
    title: row.title,
    model: row.model,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    lastOpenedAt: row.lastOpenedAt,
    isPinned: row.isPinned === 1,
    totalPromptTokens: row.totalPromptTokens,
    totalCompletionTokens: row.totalCompletionTokens,
    totalTokens: row.totalTokens,
    totalCostUsd: row.totalCostUsd,
  };
}

function rowToMessage(row: MessageRow): AIConversationMessage {
  return {
    id: row.id,
    conversationId: row.conversationId,
    role: row.role as "user" | "assistant" | "system",
    content: row.content,
    createdAt: row.createdAt,
    promptTokens: row.promptTokens ?? undefined,
    completionTokens: row.completionTokens ?? undefined,
    totalTokens: row.totalTokens ?? undefined,
    estimatedCostUsd: row.estimatedCostUsd ?? undefined,
  };
}

/**
 * Normalize workspaceId sentinel values.
 * UI may pass -1 to mean "workspace-less" — convert to NULL.
 * Non-negative integers pass through unchanged.
 */
function normalizeWorkspaceId(workspaceId: number | null): number | null {
  if (workspaceId === null || workspaceId === -1) return null;
  return workspaceId;
}

// ── Repository ────────────────────────────────────────────────────────────────

export class AIConversationRepository {
  private db!: Database;
  private dbPath?: string;
  private initialized = false;

  private constructor() {}

  /**
   * Open (or create) the conversation database.
   * @param dbPath  Path to the SQLite file. If omitted, runs in-memory only.
   * @param wasmPath  Override for sql.js WASM file location.
   */
  static async open(
    dbPath?: string,
    wasmPath?: string
  ): Promise<AIConversationRepository> {
    const SQL = await getSqlRuntime(wasmPath);
    let db: Database;

    if (dbPath && existsSync(dbPath)) {
      db = new SQL.Database(await readFile(dbPath));
    } else {
      db = new SQL.Database();
    }

    const repo = new AIConversationRepository();
    repo.db = db;
    repo.dbPath = dbPath;
    repo.initialize();
    repo.runSafeMigrations();
    await repo.persist();
    repo.initialized = true;
    return repo;
  }

  // ── Schema ──────────────────────────────────────────────────────────────────

  private initialize(): void {
    // Conversations table
    this.db.run(`
      CREATE TABLE IF NOT EXISTS ai_conversations (
        id TEXT PRIMARY KEY,
        workspaceId INTEGER,
        title TEXT NOT NULL DEFAULT '新对话',
        model TEXT NOT NULL DEFAULT 'deepseek-chat',
        createdAt TEXT NOT NULL,
        updatedAt TEXT NOT NULL,
        lastOpenedAt TEXT NOT NULL,
        isPinned INTEGER NOT NULL DEFAULT 0
      )
    `);

    // Messages table (child of conversations)
    this.db.run(`
      CREATE TABLE IF NOT EXISTS ai_conversation_messages (
        id TEXT PRIMARY KEY,
        conversationId TEXT NOT NULL,
        role TEXT NOT NULL CHECK(role IN ('user', 'assistant', 'system')),
        content TEXT NOT NULL DEFAULT '',
        createdAt TEXT NOT NULL,
        FOREIGN KEY (conversationId) REFERENCES ai_conversations(id) ON DELETE CASCADE
      )
    `);

    // Indexes for performance
    this.db.run(`
      CREATE INDEX IF NOT EXISTS idx_conv_workspace
        ON ai_conversations(workspaceId)
    `);
    this.db.run(`
      CREATE INDEX IF NOT EXISTS idx_conv_lastOpened
        ON ai_conversations(lastOpenedAt)
    `);
    this.db.run(`
      CREATE INDEX IF NOT EXISTS idx_msg_conversation
        ON ai_conversation_messages(conversationId)
    `);
    this.db.run(`
      CREATE INDEX IF NOT EXISTS idx_msg_createdAt
        ON ai_conversation_messages(createdAt)
    `);
  }

  /**
   * Run safe ALTER TABLE migrations for Phase 2-D-2 columns.
   * Uses IF NOT EXISTS pattern via PRAGMA table_info, so existing databases
   * continue to work and no data is lost.
   */
  private runSafeMigrations(): void {
    // ── ai_conversation_messages ──
    this.addColumnIfNotExists(
      "ai_conversation_messages",
      "promptTokens",
      "INTEGER NULL"
    );
    this.addColumnIfNotExists(
      "ai_conversation_messages",
      "completionTokens",
      "INTEGER NULL"
    );
    this.addColumnIfNotExists(
      "ai_conversation_messages",
      "totalTokens",
      "INTEGER NULL"
    );
    this.addColumnIfNotExists(
      "ai_conversation_messages",
      "estimatedCostUsd",
      "REAL NULL"
    );

    // ── ai_conversations ──
    this.addColumnIfNotExists(
      "ai_conversations",
      "totalPromptTokens",
      "INTEGER NOT NULL DEFAULT 0"
    );
    this.addColumnIfNotExists(
      "ai_conversations",
      "totalCompletionTokens",
      "INTEGER NOT NULL DEFAULT 0"
    );
    this.addColumnIfNotExists(
      "ai_conversations",
      "totalTokens",
      "INTEGER NOT NULL DEFAULT 0"
    );
    this.addColumnIfNotExists(
      "ai_conversations",
      "totalCostUsd",
      "REAL NOT NULL DEFAULT 0"
    );
    this.addColumnIfNotExists(
      "ai_conversations",
      "isPinned",
      "INTEGER NOT NULL DEFAULT 0"
    );
  }

  /**
   * Add a column only if it does not already exist.
   * Uses PRAGMA table_info to check.
   */
  private addColumnIfNotExists(
    table: string,
    column: string,
    definition: string
  ): void {
    const columns = this.query<{ name: string }>(
      `PRAGMA table_info(${table})`,
      []
    );
    const exists = columns.some((c) => c.name === column);
    if (!exists) {
      this.db.run(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
    }
  }

  // ── Conversation CRUD ───────────────────────────────────────────────────────

  /**
   * List all conversations for a specific workspace (or global if null).
   * Ordered by lastOpenedAt descending.
   *
   * - workspaceId = null → workspace-less conversations (WHERE workspaceId IS NULL)
   * - workspaceId = N → conversations scoped to that workspace (WHERE workspaceId = ?)
   * - UI sentinel -1 is normalized to null before querying.
   */
  async listConversations(
    workspaceId: number | null
  ): Promise<AIConversation[]> {
    const normalizedWsId = normalizeWorkspaceId(workspaceId);
    let rows: ConversationRow[];
    if (normalizedWsId === null) {
      rows = this.query<ConversationRow>(
        `SELECT * FROM ai_conversations
         WHERE workspaceId IS NULL
         ORDER BY isPinned DESC, lastOpenedAt DESC`,
        []
      );
    } else {
      rows = this.query<ConversationRow>(
        `SELECT * FROM ai_conversations
         WHERE workspaceId = ?
         ORDER BY isPinned DESC, lastOpenedAt DESC`,
        [normalizedWsId]
      );
    }
    return rows.map(rowToConversation);
  }

  /**
   * List ALL conversations across all workspaces, including global ones.
   * Used by backup/export to capture every conversation regardless of scope.
   */
  async listAllConversations(): Promise<AIConversation[]> {
    const rows = this.query<ConversationRow>(
      `SELECT * FROM ai_conversations
       ORDER BY isPinned DESC, lastOpenedAt DESC`,
      []
    );
    return rows.map(rowToConversation);
  }

  /**
   * Get a single conversation by ID.
   */
  async getConversation(id: string): Promise<AIConversation | null> {
    const rows = this.query<ConversationRow>(
      "SELECT * FROM ai_conversations WHERE id = ?",
      [id]
    );
    return rows.length > 0 ? rowToConversation(rows[0]) : null;
  }

  /**
   * Create a new conversation.
   *
   * UI sentinel -1 is normalized to null (workspace-less).
   */
  async createConversation(
    workspaceId: number | null,
    title?: string,
    model?: string
  ): Promise<AIConversation> {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const normalizedWsId = normalizeWorkspaceId(workspaceId);

    this.db.run(
      `INSERT INTO ai_conversations
        (id, workspaceId, title, model, createdAt, updatedAt, lastOpenedAt,
         isPinned, totalPromptTokens, totalCompletionTokens, totalTokens, totalCostUsd)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0, 0, 0, 0)`,
      [
        id,
        normalizedWsId,
        title ?? "新对话",
        model ?? "deepseek-chat",
        now,
        now,
        now,
      ]
    );

    await this.persist();
    const created = await this.getConversation(id);
    if (!created) throw new Error("Conversation was not created");
    return created;
  }

  /**
   * Update a conversation's title.
   */
  async updateConversationTitle(
    id: string,
    title: string
  ): Promise<AIConversation> {
    const existing = await this.getConversation(id);
    if (!existing) throw new Error(`Conversation ${id} not found`);

    const now = new Date().toISOString();
    this.db.run(
      "UPDATE ai_conversations SET title = ?, updatedAt = ? WHERE id = ?",
      [title, now, id]
    );
    await this.persist();

    const updated = await this.getConversation(id);
    if (!updated) throw new Error(`Conversation ${id} not found after update`);
    return updated;
  }

  /**
   * Update a conversation's model.
   * Phase 2-D-3: Model Switching
   */
  async updateConversationModel(
    id: string,
    model: string
  ): Promise<AIConversation> {
    const existing = await this.getConversation(id);
    if (!existing) throw new Error(`Conversation ${id} not found`);

    const now = new Date().toISOString();
    this.db.run(
      "UPDATE ai_conversations SET model = ?, updatedAt = ? WHERE id = ?",
      [model, now, id]
    );
    await this.persist();

    const updated = await this.getConversation(id);
    if (!updated) throw new Error(`Conversation ${id} not found after update`);
    return updated;
  }

  async pinConversation(id: string): Promise<AIConversation> {
    const existing = await this.getConversation(id);
    if (!existing) throw new Error(`Conversation ${id} not found`);
    const now = new Date().toISOString();
    this.db.run(
      "UPDATE ai_conversations SET isPinned = 1, updatedAt = ? WHERE id = ?",
      [now, id]
    );
    await this.persist();
    const updated = await this.getConversation(id);
    if (!updated) throw new Error(`Conversation ${id} not found after pin`);
    return updated;
  }

  async unpinConversation(id: string): Promise<AIConversation> {
    const existing = await this.getConversation(id);
    if (!existing) throw new Error(`Conversation ${id} not found`);
    const now = new Date().toISOString();
    this.db.run(
      "UPDATE ai_conversations SET isPinned = 0, updatedAt = ? WHERE id = ?",
      [now, id]
    );
    await this.persist();
    const updated = await this.getConversation(id);
    if (!updated) throw new Error(`Conversation ${id} not found after unpin`);
    return updated;
  }

  /**
   * Delete a conversation and all its messages.
   */
  async deleteConversation(id: string): Promise<void> {
    // Messages are cascade-deleted by FK
    this.db.run("DELETE FROM ai_conversation_messages WHERE conversationId = ?", [id]);
    this.db.run("DELETE FROM ai_conversations WHERE id = ?", [id]);
    await this.persist();
  }

  // ── Message CRUD ────────────────────────────────────────────────────────────

  /**
   * List all messages in a conversation, ordered by creation time.
   */
  async listMessages(conversationId: string): Promise<AIConversationMessage[]> {
    const rows = this.query<MessageRow>(
      "SELECT * FROM ai_conversation_messages WHERE conversationId = ? ORDER BY createdAt ASC",
      [conversationId]
    );
    return rows.map(rowToMessage);
  }

  /**
   * Add a message to a conversation.
   *
   * For assistant messages, optional usage fields can be provided.
   * After insert, conversation aggregate usage is recalculated.
   */
  async addMessage(
    conversationId: string,
    role: "user" | "assistant" | "system",
    content: string,
    usage?: {
      promptTokens?: number | null;
      completionTokens?: number | null;
      totalTokens?: number | null;
      estimatedCostUsd?: number | null;
    }
  ): Promise<AIConversationMessage> {
    // Verify conversation exists
    const conv = await this.getConversation(conversationId);
    if (!conv) throw new Error(`Conversation ${conversationId} not found`);

    const id = crypto.randomUUID();
    const now = new Date().toISOString();

    this.db.run(
      `INSERT INTO ai_conversation_messages
        (id, conversationId, role, content, createdAt,
         promptTokens, completionTokens, totalTokens, estimatedCostUsd)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        conversationId,
        role,
        content,
        now,
        usage?.promptTokens ?? null,
        usage?.completionTokens ?? null,
        usage?.totalTokens ?? null,
        usage?.estimatedCostUsd ?? null,
      ]
    );

    // Bump conversation timestamps
    this.db.run(
      "UPDATE ai_conversations SET updatedAt = ?, lastOpenedAt = ? WHERE id = ?",
      [now, now, conversationId]
    );

    // Recalculate aggregate usage for the conversation
    await this.recalculateConversationUsage(conversationId);

    await this.persist();

    return {
      id,
      conversationId,
      role,
      content,
      createdAt: now,
      promptTokens: usage?.promptTokens ?? null,
      completionTokens: usage?.completionTokens ?? null,
      totalTokens: usage?.totalTokens ?? null,
      estimatedCostUsd: usage?.estimatedCostUsd ?? null,
    };
  }

  /**
   * Delete all messages in a conversation.
   * After deletion, conversation aggregate usage is recalculated.
   */
  async deleteMessages(conversationId: string): Promise<void> {
    this.db.run(
      "DELETE FROM ai_conversation_messages WHERE conversationId = ?",
      [conversationId]
    );

    // Reset aggregate usage to zero
    this.db.run(
      `UPDATE ai_conversations SET
        totalPromptTokens = 0,
        totalCompletionTokens = 0,
        totalTokens = 0,
        totalCostUsd = 0
       WHERE id = ?`,
      [conversationId]
    );

    await this.persist();
  }

  async deleteMessage(messageId: string): Promise<void> {
    const rows = this.query<{ conversationId: string }>(
      "SELECT conversationId FROM ai_conversation_messages WHERE id = ?",
      [messageId],
    );
    if (rows.length === 0) return;
    const conversationId = rows[0].conversationId;
    this.db.run("DELETE FROM ai_conversation_messages WHERE id = ?", [messageId]);
    await this.recalculateConversationUsage(conversationId);
    await this.persist();
  }

  // ── Usage aggregation (Phase 2-D-2) ─────────────────────────────────────────

  /**
   * Recalculate aggregate usage for a conversation from its messages.
   * Updates the ai_conversations row in-place.
   */
  async recalculateConversationUsage(conversationId: string): Promise<void> {
    this.db.run(
      `UPDATE ai_conversations SET
        totalPromptTokens = (
          SELECT COALESCE(SUM(COALESCE(promptTokens, 0)), 0)
          FROM ai_conversation_messages
          WHERE conversationId = ?
        ),
        totalCompletionTokens = (
          SELECT COALESCE(SUM(COALESCE(completionTokens, 0)), 0)
          FROM ai_conversation_messages
          WHERE conversationId = ?
        ),
        totalTokens = (
          SELECT COALESCE(SUM(COALESCE(totalTokens, 0)), 0)
          FROM ai_conversation_messages
          WHERE conversationId = ?
        ),
        totalCostUsd = (
          SELECT COALESCE(SUM(COALESCE(estimatedCostUsd, 0)), 0)
          FROM ai_conversation_messages
          WHERE conversationId = ?
        )
       WHERE id = ?`,
      [
        conversationId,
        conversationId,
        conversationId,
        conversationId,
        conversationId,
      ]
    );
  }

  /**
   * Get aggregate usage summary for a conversation.
   */
  async getConversationUsage(
    conversationId: string
  ): Promise<ConversationUsageSummary> {
    const conv = await this.getConversation(conversationId);
    if (!conv) {
      return {
        totalPromptTokens: 0,
        totalCompletionTokens: 0,
        totalTokens: 0,
        totalCostUsd: 0,
      };
    }
    return {
      totalPromptTokens: conv.totalPromptTokens,
      totalCompletionTokens: conv.totalCompletionTokens,
      totalTokens: conv.totalTokens,
      totalCostUsd: conv.totalCostUsd,
    };
  }

  // ── Last active ─────────────────────────────────────────────────────────────

  /**
   * Get the most recently opened conversation for a workspace.
   *
   * - workspaceId = null → workspace-less conversations
   * - workspaceId = N → conversations scoped to that workspace
   * - UI sentinel -1 is normalized to null before querying.
   */
  async getLastActiveConversation(
    workspaceId: number | null
  ): Promise<AIConversation | null> {
    const normalizedWsId = normalizeWorkspaceId(workspaceId);
    let rows: ConversationRow[];
    if (normalizedWsId === null) {
      rows = this.query<ConversationRow>(
        `SELECT * FROM ai_conversations
         WHERE workspaceId IS NULL
         ORDER BY lastOpenedAt DESC
         LIMIT 1`,
        []
      );
    } else {
      rows = this.query<ConversationRow>(
        `SELECT * FROM ai_conversations
         WHERE workspaceId = ?
         ORDER BY lastOpenedAt DESC
         LIMIT 1`,
        [normalizedWsId]
      );
    }
    return rows.length > 0 ? rowToConversation(rows[0]) : null;
  }

  /**
   * Update the lastOpenedAt timestamp (touch) for a conversation.
   */
  async touchConversation(id: string): Promise<void> {
    const now = new Date().toISOString();
    this.db.run(
      "UPDATE ai_conversations SET lastOpenedAt = ?, updatedAt = ? WHERE id = ?",
      [now, now, id]
    );
    await this.persist();
  }

  // ── Backup Restore (Phase 2-D-6) ────────────────────────────────────────────

  /**
   * Upsert a full conversation with all its messages from a backup.
   * Used by Phase 2-D-6 backup restore to preserve original IDs and timestamps.
   */
  async upsertFromBackup(conv: {
    conversation: { id: string; workspaceId: number | null; title: string; model: string; createdAt: string; updatedAt: string; lastOpenedAt: string; isPinned?: boolean | number | null; totalPromptTokens: number | null; totalCompletionTokens: number | null; totalTokens: number | null; totalCostUsd: number | null };
    messages: { id: string; conversationId: string; role: string; content: string; createdAt: string; promptTokens: number | null; completionTokens: number | null; totalTokens: number | null; estimatedCostUsd: number | null }[];
  }): Promise<void> {
    const c = conv.conversation;
    const normalizedWsId = normalizeWorkspaceId(c.workspaceId);

    // Insert or replace conversation
    this.db.run(
      `INSERT OR REPLACE INTO ai_conversations
        (id, workspaceId, title, model, createdAt, updatedAt, lastOpenedAt,
         isPinned, totalPromptTokens, totalCompletionTokens, totalTokens, totalCostUsd)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        c.id,
        normalizedWsId,
        c.title,
        c.model,
        c.createdAt,
        c.updatedAt,
        c.lastOpenedAt,
        c.isPinned ? 1 : 0,
        c.totalPromptTokens ?? 0,
        c.totalCompletionTokens ?? 0,
        c.totalTokens ?? 0,
        c.totalCostUsd ?? 0,
      ]
    );

    // Delete any existing messages for this conversation
    this.db.run(
      "DELETE FROM ai_conversation_messages WHERE conversationId = ?",
      [c.id]
    );

    // Insert all messages
    for (const msg of conv.messages) {
      this.db.run(
        `INSERT OR REPLACE INTO ai_conversation_messages
          (id, conversationId, role, content, createdAt,
           promptTokens, completionTokens, totalTokens, estimatedCostUsd)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          msg.id,
          msg.conversationId,
          msg.role,
          msg.content,
          msg.createdAt,
          msg.promptTokens ?? null,
          msg.completionTokens ?? null,
          msg.totalTokens ?? null,
          msg.estimatedCostUsd ?? null,
        ]
      );
    }

    await this.persist();
  }

  // ── Lifecycle ───────────────────────────────────────────────────────────────

  /**
   * Persist changes to disk, then close the database.
   */
  async close(): Promise<void> {
    await this.persist();
    this.db.close();
  }

  // ── Internal ────────────────────────────────────────────────────────────────

  private query<T extends object>(
    sql: string,
    params: SqlValue[] = []
  ): T[] {
    const statement = this.db.prepare(sql);
    const rows: T[] = [];
    try {
      statement.bind(params);
      while (statement.step()) {
        rows.push(statement.getAsObject() as T);
      }
    } finally {
      statement.free();
    }
    return rows;
  }

  private async persist(): Promise<void> {
    if (!this.dbPath) return;
    await mkdir(path.dirname(this.dbPath), { recursive: true });
    await writeFile(this.dbPath, Buffer.from(this.db.export()));
  }
}