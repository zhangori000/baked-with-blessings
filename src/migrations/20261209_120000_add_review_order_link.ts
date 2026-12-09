import { MigrateDownArgs, MigrateUpArgs, sql } from '@payloadcms/db-postgres'

// A review can point at the order it is about. Additive: three nullable columns on "reviews",
// a foreign key to "orders", and a unique index so an order is reviewed at most once (rows
// with no order are not affected by the index).
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "reviews" ADD COLUMN IF NOT EXISTS "order_id" integer;
    ALTER TABLE "reviews" ADD COLUMN IF NOT EXISTS "ordered_on" timestamp(3) with time zone;
    ALTER TABLE "reviews" ADD COLUMN IF NOT EXISTS "ordered_items" varchar;

    DO $$ BEGIN
      ALTER TABLE "reviews"
        ADD CONSTRAINT "reviews_order_id_orders_id_fk"
        FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id")
        ON DELETE set null ON UPDATE no action;
    EXCEPTION
      WHEN duplicate_object THEN null;
    END $$;

    CREATE UNIQUE INDEX IF NOT EXISTS "reviews_order_idx" ON "reviews" USING btree ("order_id");
  `)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    DROP INDEX IF EXISTS "reviews_order_idx";
    ALTER TABLE "reviews" DROP CONSTRAINT IF EXISTS "reviews_order_id_orders_id_fk";
    ALTER TABLE "reviews" DROP COLUMN IF EXISTS "ordered_items";
    ALTER TABLE "reviews" DROP COLUMN IF EXISTS "ordered_on";
    ALTER TABLE "reviews" DROP COLUMN IF EXISTS "order_id";
  `)
}
