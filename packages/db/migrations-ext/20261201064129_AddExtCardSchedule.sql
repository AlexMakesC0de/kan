CREATE TABLE "ext_card_schedule" (
	"cardId" bigint PRIMARY KEY NOT NULL,
	"startDate" timestamp NOT NULL,
	"updatedAt" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ext_card_schedule" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "ext_card_schedule" ADD CONSTRAINT "ext_card_schedule_cardId_card_id_fk" FOREIGN KEY ("cardId") REFERENCES "public"."card"("id") ON DELETE cascade ON UPDATE no action;