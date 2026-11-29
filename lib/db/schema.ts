import { jsonb, pgTable, text, timestamp } from 'drizzle-orm/pg-core'

export type InvestigationPayload = {
  notes?: string
  findings?: string[]
  tags?: string[]
  [key: string]: unknown
}

export const investigations = pgTable('trace_investigations', {
  id: text('id').primaryKey(),
  userId: text('userId').notNull(),
  name: text('name').notNull(),
  category: text('category').notNull(),
  target: text('target').notNull(),
  status: text('status').notNull().default('active'),
  payload: jsonb('payload').$type<InvestigationPayload>().notNull().default({}),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const evidence = pgTable('trace_evidence', {
  id: text('id').primaryKey(),
  userId: text('userId').notNull(),
  investigationId: text('investigation_id'),
  title: text('title').notNull(),
  sourceUrl: text('source_url').notNull(),
  sourceType: text('source_type').notNull(),
  excerpt: text('excerpt'),
  metadata: jsonb('metadata').$type<Record<string, unknown>>().notNull().default({}),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})
