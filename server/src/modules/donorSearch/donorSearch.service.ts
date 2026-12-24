import { User } from "../user/user.model.js";
import type { DonorSearchQuery } from "./donorSearch.validation.js";

export interface PublicDonor {
    id: string;
    name: string;
    bloodGroup: string | null;
    district: string | null;
    upazila: string | null;
    image: string | null;
    donationCount: number;
    lastDonationAt: Date | null;
}

export interface SearchResult {
    data: PublicDonor[];
    pagination: { page: number; limit: number; total: number; totalPages: number };
}

// Public donor projection: only donor-facing information. Never email,
// phone, role/status, Better Auth records or internal audit fields
// (blockedAt, blockedReason) — those are private account data.
const toPublicDonor = (user: InstanceType<typeof User>): PublicDonor => ({
    id: user._id.toString(),
    name: user.name,
    bloodGroup: user.bloodGroup ?? null,
    district: user.district ?? null,
    upazila: user.upazila ?? null,
    image: user.image ?? null,
    donationCount: user.donationCount,
    lastDonationAt: user.lastDonationAt ?? null,
});

/**
 * Public donor search: exact match on all three criteria together
 * (bloodGroup AND district AND upazila), only `role: "donor"` accounts.
 * Status is intentionally not filtered — a block restricts request
 * creation only (BR-06), it does not remove a donor from search results.
 * No other filters exist; an incomplete search never reaches this
 * function (the query schema rejects it first).
 */
export const searchDonors = async (query: DonorSearchQuery): Promise<SearchResult> => {
    const filter: Record<string, unknown> = {
        role: "donor",
        bloodGroup: query.bloodGroup,
        district: query.district,
        upazila: query.upazila,
    };
    const total = await User.countDocuments(filter);
    const data = await User.find(filter)
        .sort({ createdAt: -1 })
        .skip((query.page - 1) * query.limit)
        .limit(query.limit);
    return {
        data: data.map(toPublicDonor),
        pagination: { page: query.page, limit: query.limit, total, totalPages: Math.ceil(total / query.limit) },
    };
};
