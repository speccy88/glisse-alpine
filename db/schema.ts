import { index, integer, primaryKey, real, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'

// Profile UUIDs are device-local and never determine ownership by themselves.
// A new start supersedes that profile's previous, unfinished run.
export const riders = sqliteTable('rank_riders', {
  id: text('id').primaryKey(),
  owner: text('owner').notNull(),
  profile: text('profile').notNull(),
  alias: text('alias').notNull(),
  avatar: integer('avatar').notNull(),
  ticket: text('ticket'),
  started: integer('started'),
  track: integer('track'),
  mode: text('mode'),
}, table => [
  uniqueIndex('rank_owner_profile').on(table.owner, table.profile),
  uniqueIndex('rank_alias').on(table.alias),
])

export const records = sqliteTable('rank_records', {
  rider: text('rider').notNull().references(() => riders.id, {onDelete: 'cascade'}),
  track: integer('track').notNull(),
  mode: text('mode').notNull(),
  time: real('time').notNull(),
  count: integer('count').notNull(),
  style: integer('style').notNull(),
}, table => [
  primaryKey({columns: [table.rider, table.track, table.mode]}),
  index('rank_fast').on(table.track, table.mode, table.time),
  index('rank_stars').on(table.track, table.mode, table.count),
  index('rank_style').on(table.track, table.mode, table.style),
])
