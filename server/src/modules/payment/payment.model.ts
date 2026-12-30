import mongoose, { HydratedDocument, Schema, Types } from "mongoose";

// Payment lifecycle statuses (docs/database-design.md §3.4, PROPOSED
// naming — frozen Stage 2). Terminal states are `success`, `failed` and
// `canceled`; `initiated`/`pending` are the only states that may still
// transition (docs/external-services.md §3.2).
export const PAYMENT_STATUSES = ["initiated", "pending", "success", "failed", "canceled"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

// Both gateways are active: Stripe is the temporary active provider when its
// credentials are configured; SSLCommerz remains intact and is used otherwise
// (and for all existing SSLCommerz records/callbacks).
export const PAYMENT_GATEWAYS = ["sslcommerz", "stripe"] as const;
export type PaymentGateway = (typeof PAYMENT_GATEWAYS)[number];

export interface IPayment {
    userId: Types.ObjectId;
    /** Integer poisha (1 BDT = 100 poisha) — docs/database-design.md §3.4. */
    amount: number;
    currency: "BDT";
    /** Server-generated unique gateway transaction id. */
    tranId: string;
    gateway: PaymentGateway;
    status: PaymentStatus;
    /** SSLCommerz `val_id` — records that a validation already ran (idempotency). */
    providerValidationId: string | null;
    /** Stripe Checkout Session ID (`cs_...`) — only set for `gateway: "stripe"`. */
    stripeSessionId: string | null;
    /** Sanitized gateway response snapshot for audit — allow-listed fields only. */
    rawCallback: Record<string, unknown> | null;
    createdAt: Date;
    updatedAt: Date;
}

export type PaymentDocument = HydratedDocument<IPayment>;

const paymentSchema = new Schema<IPayment>(
    {
        userId: { type: Schema.Types.ObjectId, ref: "User", required: true, immutable: true },
        amount: {
            type: Number,
            required: true,
            min: 1,
            validate: {
                validator: Number.isInteger,
                message: "amount must be a positive integer (poisha)",
            },
        },
        currency: { type: String, enum: ["BDT"], required: true, default: "BDT", immutable: true },
        tranId: { type: String, required: true, trim: true },
        gateway: { type: String, enum: PAYMENT_GATEWAYS, required: true, default: "sslcommerz", immutable: true },
        status: { type: String, enum: PAYMENT_STATUSES, required: true, default: "initiated" },
        providerValidationId: { type: String, default: null, trim: true },
        stripeSessionId: { type: String, default: null, trim: true },
        rawCallback: { type: Schema.Types.Mixed, default: null },
    },
    { timestamps: true, versionKey: false }
);

// docs/database-design.md §3.4: unique transaction reference, own-history
// lookup, and funding-total / admin listings.
paymentSchema.index({ tranId: 1 }, { unique: true });
paymentSchema.index({ userId: 1, createdAt: -1 });
paymentSchema.index({ status: 1, createdAt: -1 });

// One unresolved (still chargeable) contribution per user — database-level
// concurrency guard for POST /payments/init (review finding F1).
// MongoDB partial indexes do not accept `$in` in partialFilterExpression, so
// the two non-terminal states are covered by two equality-filtered unique
// indexes: at most one `initiated` AND at most one `pending` record per user.
// Combined with the reconcile-before-create and the post-insert audit in
// payment.service.ts, simultaneous init requests can never open two payable
// gateway sessions — the losing insert fails with E11000, which the service
// maps to the existing 409 DUPLICATE_RESOURCE conflict response.
// NOTE: a deviation from the three indexes listed in database-design.md §3.4
// (approved as a narrow concurrency-safety adjustment; docs not modified).
paymentSchema.index(
    { userId: 1 },
    { unique: true, partialFilterExpression: { status: "initiated" }, name: "user_one_initiated" }
);
paymentSchema.index(
    { userId: 1 },
    { unique: true, partialFilterExpression: { status: "pending" }, name: "user_one_pending" }
);

// One payment record per Stripe Checkout Session (Stripe's `cs_...` id is never
// forced into SSLCommerz's `providerValidationId`).
paymentSchema.index(
    { stripeSessionId: 1 },
    {
        unique: true,
        partialFilterExpression: { stripeSessionId: { $type: "string" } },
        name: "payment_one_stripe_session",
    }
);

export const Payment = mongoose.model("Payment", paymentSchema);
