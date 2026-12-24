import mongoose, { Schema } from "mongoose";

// Application-owned fields of the `donation_requests` collection
// (docs/database-design.md §3.3).
const donationRequestSchema = new Schema(
    {
        requesterId: { type: Schema.Types.ObjectId, required: true, index: true },
        recipientName: { type: String, required: true },
        recipientPhone: { type: String, required: true },
        bloodGroup: { type: String, required: true },
        hospital: { type: String, required: true },
        address: { type: String, required: true },
        // Recipient location (assignment; not in database-design §3.3 —
        // reported as a docs gap). Validated against the vendored
        // Bangladesh geocode dataset at the API boundary.
        district: { type: String, required: true },
        upazila: { type: String, required: true },
        donationDate: { type: Date, required: true },
        message: { type: String, default: null },
        status: {
            type: String,
            enum: ["pending", "inprogress", "done", "canceled"],
            default: "pending",
        },
        confirmedById: { type: Schema.Types.ObjectId, default: null },
        confirmedAt: { type: Date, default: null },
    },
    { timestamps: true }
);

donationRequestSchema.index({ status: 1, createdAt: -1 });
donationRequestSchema.index({ requesterId: 1, createdAt: -1 });
donationRequestSchema.index({ confirmedById: 1 });
donationRequestSchema.index({ bloodGroup: 1, status: 1 });

export const DonationRequest = mongoose.model("DonationRequest", donationRequestSchema);
