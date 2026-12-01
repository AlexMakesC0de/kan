CREATE TABLE "ext_list_status" (
	"listId" bigint PRIMARY KEY NOT NULL,
	"status" varchar(20) NOT NULL,
	"updatedAt" timestamp DEFAULT now() NOT NULL,
	"updatedBy" uuid
);
--> statement-breakpoint
ALTER TABLE "ext_list_status" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "ext_list_status" ADD CONSTRAINT "ext_list_status_listId_list_id_fk" FOREIGN KEY ("listId") REFERENCES "public"."list"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ext_list_status" ADD CONSTRAINT "ext_list_status_updatedBy_user_id_fk" FOREIGN KEY ("updatedBy") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
INSERT INTO "workspace_slugs" ("slug", "type") VALUES ('reports', 'reserved') ON CONFLICT ("slug") DO NOTHING;
