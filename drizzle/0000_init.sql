CREATE TABLE "orders" (
	"id" text PRIMARY KEY NOT NULL,
	"kind" text DEFAULT 'reload' NOT NULL,
	"provider_key" text NOT NULL,
	"provider_code" text NOT NULL,
	"provider_name" text NOT NULL,
	"account_number" text NOT NULL,
	"amount_cents" integer NOT NULL,
	"fee_cents" integer NOT NULL,
	"total_cents" integer NOT NULL,
	"customer_mobile" text,
	"customer_name" text,
	"customer_email" text,
	"status" text NOT NULL,
	"checkout_id" text,
	"checkout_url" text,
	"payment_id" text,
	"zreload_ref" text,
	"zreload_code" integer,
	"zreload_message" text,
	"zreload_raw" text,
	"attempts" integer DEFAULT 0 NOT NULL,
	"note" text,
	"client_ip" text,
	"partner" text,
	"partner_ref" text,
	"partner_return_url" text,
	"partner_notified_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"paid_at" timestamp with time zone,
	"completed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE INDEX "orders_status" ON "orders" USING btree ("status");--> statement-breakpoint
CREATE INDEX "orders_created" ON "orders" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "orders_mobile" ON "orders" USING btree ("customer_mobile");--> statement-breakpoint
CREATE UNIQUE INDEX "orders_partner_ref" ON "orders" USING btree ("partner","partner_ref") WHERE "orders"."partner" IS NOT NULL;