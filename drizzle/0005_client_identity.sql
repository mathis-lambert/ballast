ALTER TABLE "clients" ADD COLUMN "website" text;--> statement-breakpoint
ALTER TABLE "clients" ADD COLUMN "logo_file_id" uuid;--> statement-breakpoint
ALTER TABLE "clients" ADD COLUMN "logo_source" text;--> statement-breakpoint
ALTER TABLE "clients" ADD CONSTRAINT "clients_logo_file_id_files_id_fk" FOREIGN KEY ("logo_file_id") REFERENCES "public"."files"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clients" ADD CONSTRAINT "clients_logo_source" CHECK (("clients"."logo_file_id" is null and "clients"."logo_source" is null) or "clients"."logo_source" in ('upload', 'website'));