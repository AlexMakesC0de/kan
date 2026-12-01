CREATE TYPE "public"."ext_goal_status" AS ENUM('not_started', 'on_track', 'at_risk', 'behind', 'done', 'cancelled');--> statement-breakpoint
CREATE TABLE "ext_goal" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"publicId" varchar(12) NOT NULL,
	"boardId" bigint NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"status" "ext_goal_status" DEFAULT 'not_started' NOT NULL,
	"endDate" date,
	"createdBy" uuid,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"updatedAt" timestamp DEFAULT now() NOT NULL,
	"deletedAt" timestamp,
	CONSTRAINT "ext_goal_publicId_unique" UNIQUE("publicId")
);
--> statement-breakpoint
ALTER TABLE "ext_goal" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "ext_goal_card" (
	"goalId" bigint NOT NULL,
	"cardId" bigint NOT NULL,
	CONSTRAINT "ext_goal_card_goalId_cardId_pk" PRIMARY KEY("goalId","cardId")
);
--> statement-breakpoint
ALTER TABLE "ext_goal_card" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "ext_goal" ADD CONSTRAINT "ext_goal_boardId_board_id_fk" FOREIGN KEY ("boardId") REFERENCES "public"."board"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ext_goal" ADD CONSTRAINT "ext_goal_createdBy_user_id_fk" FOREIGN KEY ("createdBy") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ext_goal_card" ADD CONSTRAINT "ext_goal_card_goalId_ext_goal_id_fk" FOREIGN KEY ("goalId") REFERENCES "public"."ext_goal"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ext_goal_card" ADD CONSTRAINT "ext_goal_card_cardId_card_id_fk" FOREIGN KEY ("cardId") REFERENCES "public"."card"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ext_goal_board_idx" ON "ext_goal" USING btree ("boardId");--> statement-breakpoint
CREATE INDEX "ext_goal_card_card_idx" ON "ext_goal_card" USING btree ("cardId");