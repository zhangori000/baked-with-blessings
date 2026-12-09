import { MigrateDownArgs, MigrateUpArgs, sql } from '@payloadcms/db-postgres'

// A review can carry the customer's own 1 to 5 star rating. Additive: one nullable column, so
// every existing review stays unrated.
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "reviews" ADD COLUMN IF NOT EXISTS "rating" numeric;
  `)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "reviews" DROP COLUMN IF EXISTS "rating";
  `)
}
