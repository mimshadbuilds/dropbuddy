import mongoose, { Schema } from "mongoose";
import { USER_ROLES, USER_STATUSES } from "../../constants/roles.js";

// Application-owned fields of the shared `users` collection
// (docs/database-design.md §3.1). Better Auth-owned fields (emailVerified,
// ...) are written by the adapter and are not declared here.
// `image` is declared because the profile update endpoint (PATCH /users/me)
// must persist the ImgBB image URL on the same user record (AP-16).
const userSchema = new Schema(
    {
        name: { type: String, required: true, minlength: 2, maxlength: 100 },
        email: { type: String, required: true, lowercase: true, trim: true },
        phone: { type: String, default: null },
        role: { type: String, enum: USER_ROLES, default: USER_ROLES[0] },
        status: { type: String, enum: USER_STATUSES, default: USER_STATUSES[0] },
        bloodGroup: { type: String, default: null },
        district: { type: String, default: null },
        // Location profile data used by the public donor search
        // (assignment requirement — field missing from database-design §3.1).
        upazila: { type: String, default: null },
        image: { type: String, default: null },
        donationCount: { type: Number, default: 0 },
        lastDonationAt: { type: Date, default: null },
        blockedAt: { type: Date, default: null },
        blockedReason: { type: String, default: null },
    },
    { timestamps: true }
);

userSchema.index({ email: 1 }, { unique: true });
userSchema.index({ role: 1, status: 1 });
// Donor search index — conditional approval in docs/database-design.md §3.1
// ("only if such search is required" — it is).
userSchema.index({ bloodGroup: 1, district: 1 });

export const User = mongoose.model("User", userSchema);
