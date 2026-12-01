CREATE TABLE "ext_my_day" (
	"userId" uuid NOT NULL,
	"cardId" bigint NOT NULL,
	"day" date NOT NULL,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "ext_my_day_userId_cardId_day_pk" PRIMARY KEY("userId","cardId","day")
);
--> statement-breakpoint
ALTER TABLE "ext_my_day" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "ext_my_day" ADD CONSTRAINT "ext_my_day_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ext_my_day" ADD CONSTRAINT "ext_my_day_cardId_card_id_fk" FOREIGN KEY ("cardId") REFERENCES "public"."card"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ext_my_day_user_day_idx" ON "ext_my_day" USING btree ("userId","day");
--> statement-breakpoint
INSERT INTO "workspace_slugs" ("slug", "type") VALUES ('my-day', 'reserved') ON CONFLICT ("slug") DO NOTHING;