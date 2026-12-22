import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_coach_messages_kind" AS ENUM('motivation', 'guidance', 'reminder');
  CREATE TABLE "clients_fees_payments" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"paid_on" timestamp(3) with time zone NOT NULL,
  	"amount" numeric,
  	"note" varchar
  );
  
  CREATE TABLE "_clients_v_version_fees_payments" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"paid_on" timestamp(3) with time zone NOT NULL,
  	"amount" numeric,
  	"note" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "coach_messages" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"client_id" integer,
  	"kind" "enum_coach_messages_kind" DEFAULT 'motivation',
  	"text" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "push_subscriptions" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"client_id" integer NOT NULL,
  	"endpoint" varchar NOT NULL,
  	"p256dh" varchar NOT NULL,
  	"auth" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "clients" ALTER COLUMN "daily_kcal_target" DROP DEFAULT;
  ALTER TABLE "_clients_v" ALTER COLUMN "version_daily_kcal_target" DROP DEFAULT;
  ALTER TABLE "clients" ADD COLUMN "phone" varchar;
  ALTER TABLE "clients" ADD COLUMN "fees_monthly_fee" numeric;
  ALTER TABLE "clients" ADD COLUMN "fees_next_due_date" timestamp(3) with time zone;
  ALTER TABLE "_clients_v" ADD COLUMN "version_phone" varchar;
  ALTER TABLE "_clients_v" ADD COLUMN "version_fees_monthly_fee" numeric;
  ALTER TABLE "_clients_v" ADD COLUMN "version_fees_next_due_date" timestamp(3) with time zone;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "coach_messages_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "push_subscriptions_id" integer;
  ALTER TABLE "clients_fees_payments" ADD CONSTRAINT "clients_fees_payments_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."clients"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_clients_v_version_fees_payments" ADD CONSTRAINT "_clients_v_version_fees_payments_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_clients_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "coach_messages" ADD CONSTRAINT "coach_messages_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "push_subscriptions" ADD CONSTRAINT "push_subscriptions_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "clients_fees_payments_order_idx" ON "clients_fees_payments" USING btree ("_order");
  CREATE INDEX "clients_fees_payments_parent_id_idx" ON "clients_fees_payments" USING btree ("_parent_id");
  CREATE INDEX "_clients_v_version_fees_payments_order_idx" ON "_clients_v_version_fees_payments" USING btree ("_order");
  CREATE INDEX "_clients_v_version_fees_payments_parent_id_idx" ON "_clients_v_version_fees_payments" USING btree ("_parent_id");
  CREATE INDEX "coach_messages_client_idx" ON "coach_messages" USING btree ("client_id");
  CREATE INDEX "coach_messages_updated_at_idx" ON "coach_messages" USING btree ("updated_at");
  CREATE INDEX "coach_messages_created_at_idx" ON "coach_messages" USING btree ("created_at");
  CREATE INDEX "push_subscriptions_client_idx" ON "push_subscriptions" USING btree ("client_id");
  CREATE UNIQUE INDEX "push_subscriptions_endpoint_idx" ON "push_subscriptions" USING btree ("endpoint");
  CREATE INDEX "push_subscriptions_updated_at_idx" ON "push_subscriptions" USING btree ("updated_at");
  CREATE INDEX "push_subscriptions_created_at_idx" ON "push_subscriptions" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_coach_messages_fk" FOREIGN KEY ("coach_messages_id") REFERENCES "public"."coach_messages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_push_subscriptions_fk" FOREIGN KEY ("push_subscriptions_id") REFERENCES "public"."push_subscriptions"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_coach_messages_id_idx" ON "payload_locked_documents_rels" USING btree ("coach_messages_id");
  CREATE INDEX "payload_locked_documents_rels_push_subscriptions_id_idx" ON "payload_locked_documents_rels" USING btree ("push_subscriptions_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "clients_fees_payments" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_clients_v_version_fees_payments" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "coach_messages" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "push_subscriptions" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "clients_fees_payments" CASCADE;
  DROP TABLE "_clients_v_version_fees_payments" CASCADE;
  DROP TABLE "coach_messages" CASCADE;
  DROP TABLE "push_subscriptions" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_coach_messages_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_push_subscriptions_fk";
  
  DROP INDEX "payload_locked_documents_rels_coach_messages_id_idx";
  DROP INDEX "payload_locked_documents_rels_push_subscriptions_id_idx";
  ALTER TABLE "clients" ALTER COLUMN "daily_kcal_target" SET DEFAULT 2000;
  ALTER TABLE "_clients_v" ALTER COLUMN "version_daily_kcal_target" SET DEFAULT 2000;
  ALTER TABLE "clients" DROP COLUMN "phone";
  ALTER TABLE "clients" DROP COLUMN "fees_monthly_fee";
  ALTER TABLE "clients" DROP COLUMN "fees_next_due_date";
  ALTER TABLE "_clients_v" DROP COLUMN "version_phone";
  ALTER TABLE "_clients_v" DROP COLUMN "version_fees_monthly_fee";
  ALTER TABLE "_clients_v" DROP COLUMN "version_fees_next_due_date";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "coach_messages_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "push_subscriptions_id";
  DROP TYPE "public"."enum_coach_messages_kind";`)
}
