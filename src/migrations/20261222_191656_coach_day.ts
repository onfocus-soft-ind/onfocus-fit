import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_clients_schedule_days" AS ENUM('1', '2', '3', '4', '5', '6', '0');
  CREATE TYPE "public"."enum__clients_v_version_schedule_days" AS ENUM('1', '2', '3', '4', '5', '6', '0');
  CREATE TYPE "public"."enum_attendance_status" AS ENUM('present', 'late', 'absent');
  CREATE TABLE "clients_schedule_days" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_clients_schedule_days",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "_clients_v_version_schedule_days" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum__clients_v_version_schedule_days",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "attendance" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"client_id" integer NOT NULL,
  	"day" varchar NOT NULL,
  	"status" "enum_attendance_status" DEFAULT 'present' NOT NULL,
  	"marked_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "clients" ADD COLUMN "schedule_slot_time" varchar;
  ALTER TABLE "_clients_v" ADD COLUMN "version_schedule_slot_time" varchar;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "attendance_id" integer;
  ALTER TABLE "clients_schedule_days" ADD CONSTRAINT "clients_schedule_days_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."clients"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_clients_v_version_schedule_days" ADD CONSTRAINT "_clients_v_version_schedule_days_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_clients_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "attendance" ADD CONSTRAINT "attendance_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "clients_schedule_days_order_idx" ON "clients_schedule_days" USING btree ("order");
  CREATE INDEX "clients_schedule_days_parent_idx" ON "clients_schedule_days" USING btree ("parent_id");
  CREATE INDEX "_clients_v_version_schedule_days_order_idx" ON "_clients_v_version_schedule_days" USING btree ("order");
  CREATE INDEX "_clients_v_version_schedule_days_parent_idx" ON "_clients_v_version_schedule_days" USING btree ("parent_id");
  CREATE INDEX "attendance_client_idx" ON "attendance" USING btree ("client_id");
  CREATE INDEX "attendance_updated_at_idx" ON "attendance" USING btree ("updated_at");
  CREATE INDEX "attendance_created_at_idx" ON "attendance" USING btree ("created_at");
  CREATE UNIQUE INDEX "client_day_idx" ON "attendance" USING btree ("client_id","day");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_attendance_fk" FOREIGN KEY ("attendance_id") REFERENCES "public"."attendance"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_attendance_id_idx" ON "payload_locked_documents_rels" USING btree ("attendance_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "clients_schedule_days" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_clients_v_version_schedule_days" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "attendance" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "clients_schedule_days" CASCADE;
  DROP TABLE "_clients_v_version_schedule_days" CASCADE;
  DROP TABLE "attendance" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_attendance_fk";
  
  DROP INDEX "payload_locked_documents_rels_attendance_id_idx";
  ALTER TABLE "clients" DROP COLUMN "schedule_slot_time";
  ALTER TABLE "_clients_v" DROP COLUMN "version_schedule_slot_time";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "attendance_id";
  DROP TYPE "public"."enum_clients_schedule_days";
  DROP TYPE "public"."enum__clients_v_version_schedule_days";
  DROP TYPE "public"."enum_attendance_status";`)
}
