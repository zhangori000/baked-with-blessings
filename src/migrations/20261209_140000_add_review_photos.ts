import { MigrateDownArgs, MigrateUpArgs, sql } from '@payloadcms/db-postgres'

// Customers can attach photos to a review. They live in their own table (review_photos), not in
// the public media library, and stay hidden until the owner ticks the review's "Show customer
// photos on the site" box. Additive and safe to run more than once.
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "review_photos" (
      "id" serial PRIMARY KEY NOT NULL,
      "alt" varchar NOT NULL,
      "approved" boolean DEFAULT false,
      "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
      "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
      "url" varchar,
      "thumbnail_u_r_l" varchar,
      "filename" varchar,
      "mime_type" varchar,
      "filesize" numeric,
      "width" numeric,
      "height" numeric,
      "focal_x" numeric,
      "focal_y" numeric,
      "sizes_thumbnail_url" varchar,
      "sizes_thumbnail_width" numeric,
      "sizes_thumbnail_height" numeric,
      "sizes_thumbnail_mime_type" varchar,
      "sizes_thumbnail_filesize" numeric,
      "sizes_thumbnail_filename" varchar
    );

    CREATE INDEX IF NOT EXISTS "review_photos_approved_idx" ON "review_photos" USING btree ("approved");
    CREATE INDEX IF NOT EXISTS "review_photos_updated_at_idx" ON "review_photos" USING btree ("updated_at");
    CREATE INDEX IF NOT EXISTS "review_photos_created_at_idx" ON "review_photos" USING btree ("created_at");
    CREATE UNIQUE INDEX IF NOT EXISTS "review_photos_filename_idx" ON "review_photos" USING btree ("filename");
    CREATE INDEX IF NOT EXISTS "review_photos_sizes_thumbnail_sizes_thumbnail_filename_idx" ON "review_photos" USING btree ("sizes_thumbnail_filename");

    ALTER TABLE "reviews" ADD COLUMN IF NOT EXISTS "customer_photos_approved" boolean DEFAULT false;

    ALTER TABLE "reviews_rels" ADD COLUMN IF NOT EXISTS "review_photos_id" integer;

    DO $$ BEGIN
      ALTER TABLE "reviews_rels"
        ADD CONSTRAINT "reviews_rels_review_photos_fk"
        FOREIGN KEY ("review_photos_id") REFERENCES "public"."review_photos"("id")
        ON DELETE cascade ON UPDATE no action;
    EXCEPTION
      WHEN duplicate_object THEN null;
    END $$;

    CREATE INDEX IF NOT EXISTS "reviews_rels_review_photos_id_idx" ON "reviews_rels" USING btree ("review_photos_id");

    ALTER TABLE "payload_locked_documents_rels" ADD COLUMN IF NOT EXISTS "review_photos_id" integer;

    DO $$ BEGIN
      ALTER TABLE "payload_locked_documents_rels"
        ADD CONSTRAINT "payload_locked_documents_rels_review_photos_fk"
        FOREIGN KEY ("review_photos_id") REFERENCES "public"."review_photos"("id")
        ON DELETE cascade ON UPDATE no action;
    EXCEPTION
      WHEN duplicate_object THEN null;
    END $$;

    CREATE INDEX IF NOT EXISTS "payload_locked_documents_rels_review_photos_id_idx"
      ON "payload_locked_documents_rels" USING btree ("review_photos_id");
  `)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_review_photos_fk";
    DROP INDEX IF EXISTS "payload_locked_documents_rels_review_photos_id_idx";
    ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "review_photos_id";

    ALTER TABLE "reviews_rels" DROP CONSTRAINT IF EXISTS "reviews_rels_review_photos_fk";
    DROP INDEX IF EXISTS "reviews_rels_review_photos_id_idx";
    ALTER TABLE "reviews_rels" DROP COLUMN IF EXISTS "review_photos_id";

    ALTER TABLE "reviews" DROP COLUMN IF EXISTS "customer_photos_approved";

    DROP TABLE IF EXISTS "review_photos" CASCADE;
  `)
}
