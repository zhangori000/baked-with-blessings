import { MigrateDownArgs, MigrateUpArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "blessing_box_votes" (
      "id" serial PRIMARY KEY NOT NULL,
      "choice" varchar NOT NULL,
      "other" varchar,
      "email" varchar,
      "voter_key" varchar NOT NULL,
      "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
      "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
    );

    CREATE TABLE IF NOT EXISTS "blessing_box_deliveries" (
      "id" serial PRIMARY KEY NOT NULL,
      "place" varchar NOT NULL,
      "box_count" numeric NOT NULL,
      "delivered_on" timestamp(3) with time zone NOT NULL,
      "note" varchar,
      "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
      "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
    );

    ALTER TABLE "site_pages" ADD COLUMN IF NOT EXISTS "blessing_boxes_enabled" boolean DEFAULT true;
    ALTER TABLE "payload_locked_documents_rels" ADD COLUMN IF NOT EXISTS "blessing_box_votes_id" integer;
    ALTER TABLE "payload_locked_documents_rels" ADD COLUMN IF NOT EXISTS "blessing_box_deliveries_id" integer;

    DO $$ BEGIN
      ALTER TABLE "payload_locked_documents_rels"
        ADD CONSTRAINT "payload_locked_documents_rels_blessing_box_votes_fk"
        FOREIGN KEY ("blessing_box_votes_id") REFERENCES "public"."blessing_box_votes"("id")
        ON DELETE cascade ON UPDATE no action;
    EXCEPTION
      WHEN duplicate_object THEN null;
    END $$;

    DO $$ BEGIN
      ALTER TABLE "payload_locked_documents_rels"
        ADD CONSTRAINT "payload_locked_documents_rels_blessing_box_deliveries_fk"
        FOREIGN KEY ("blessing_box_deliveries_id") REFERENCES "public"."blessing_box_deliveries"("id")
        ON DELETE cascade ON UPDATE no action;
    EXCEPTION
      WHEN duplicate_object THEN null;
    END $$;

    CREATE UNIQUE INDEX IF NOT EXISTS "blessing_box_votes_voter_key_idx" ON "blessing_box_votes" USING btree ("voter_key");
    CREATE INDEX IF NOT EXISTS "blessing_box_votes_updated_at_idx" ON "blessing_box_votes" USING btree ("updated_at");
    CREATE INDEX IF NOT EXISTS "blessing_box_votes_created_at_idx" ON "blessing_box_votes" USING btree ("created_at");
    CREATE INDEX IF NOT EXISTS "blessing_box_deliveries_updated_at_idx" ON "blessing_box_deliveries" USING btree ("updated_at");
    CREATE INDEX IF NOT EXISTS "blessing_box_deliveries_created_at_idx" ON "blessing_box_deliveries" USING btree ("created_at");
    CREATE INDEX IF NOT EXISTS "payload_locked_documents_rels_blessing_box_votes_id_idx" ON "payload_locked_documents_rels" USING btree ("blessing_box_votes_id");
    CREATE INDEX IF NOT EXISTS "payload_locked_documents_rels_blessing_box_deliveries_id_idx" ON "payload_locked_documents_rels" USING btree ("blessing_box_deliveries_id");
  `)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_blessing_box_votes_fk";
    ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_blessing_box_deliveries_fk";
    DROP INDEX IF EXISTS "payload_locked_documents_rels_blessing_box_votes_id_idx";
    DROP INDEX IF EXISTS "payload_locked_documents_rels_blessing_box_deliveries_id_idx";
    ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "blessing_box_votes_id";
    ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "blessing_box_deliveries_id";
    ALTER TABLE "site_pages" DROP COLUMN IF EXISTS "blessing_boxes_enabled";
    DROP TABLE IF EXISTS "blessing_box_votes" CASCADE;
    DROP TABLE IF EXISTS "blessing_box_deliveries" CASCADE;
  `)
}
