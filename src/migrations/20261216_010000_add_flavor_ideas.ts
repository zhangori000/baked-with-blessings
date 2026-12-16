import { MigrateDownArgs, MigrateUpArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    DO $$ BEGIN
      CREATE TYPE "public"."enum_site_pages_flavor_page_shows" AS ENUM('ideas', 'vote');
    EXCEPTION
      WHEN duplicate_object THEN null;
    END $$;

    CREATE TABLE IF NOT EXISTS "flavor_ideas" (
      "id" serial PRIMARY KEY NOT NULL,
      "idea" varchar NOT NULL,
      "name" varchar,
      "hidden" boolean DEFAULT false,
      "voter_key" varchar NOT NULL,
      "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
      "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
    );

    ALTER TABLE "site_pages" ADD COLUMN IF NOT EXISTS "flavor_page_shows" "enum_site_pages_flavor_page_shows" DEFAULT 'ideas';
    ALTER TABLE "payload_locked_documents_rels" ADD COLUMN IF NOT EXISTS "flavor_ideas_id" integer;

    DO $$ BEGIN
      ALTER TABLE "payload_locked_documents_rels"
        ADD CONSTRAINT "payload_locked_documents_rels_flavor_ideas_fk"
        FOREIGN KEY ("flavor_ideas_id") REFERENCES "public"."flavor_ideas"("id")
        ON DELETE cascade ON UPDATE no action;
    EXCEPTION
      WHEN duplicate_object THEN null;
    END $$;

    CREATE INDEX IF NOT EXISTS "flavor_ideas_hidden_idx" ON "flavor_ideas" USING btree ("hidden");
    CREATE INDEX IF NOT EXISTS "flavor_ideas_voter_key_idx" ON "flavor_ideas" USING btree ("voter_key");
    CREATE INDEX IF NOT EXISTS "flavor_ideas_updated_at_idx" ON "flavor_ideas" USING btree ("updated_at");
    CREATE INDEX IF NOT EXISTS "flavor_ideas_created_at_idx" ON "flavor_ideas" USING btree ("created_at");
    CREATE INDEX IF NOT EXISTS "payload_locked_documents_rels_flavor_ideas_id_idx" ON "payload_locked_documents_rels" USING btree ("flavor_ideas_id");
  `)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_flavor_ideas_fk";
    DROP INDEX IF EXISTS "payload_locked_documents_rels_flavor_ideas_id_idx";
    ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "flavor_ideas_id";
    ALTER TABLE "site_pages" DROP COLUMN IF EXISTS "flavor_page_shows";
    DROP TABLE IF EXISTS "flavor_ideas" CASCADE;
    DROP TYPE IF EXISTS "public"."enum_site_pages_flavor_page_shows";
  `)
}
