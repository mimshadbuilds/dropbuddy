import { User } from "./user.model.js";
import { AppError } from "../../errors/AppError.js";
import { ERROR_CODES } from "../../constants/errorCodes.js";
import { assertLocationPair } from "../../utils/locationValidation.js";
import type { AuthenticatedUser } from "../../types/express.js";
import type { ProfileUpdateInput, ListQuery, RoleUpdateInput, StatusUpdateInput } from "./user.validation.js";
import type { UserRole, UserStatus } from "../../constants/roles.js";

const notFound = (): AppError => new AppError(404, "User not found", ERROR_CODES.NOT_FOUND);
const forbidden = (message: string): AppError =>
    new AppError(403, message, ERROR_CODES.FORBIDDEN);

// Escape user input so it is matched literally (docs/api-design.md §5:
// search is a case-insensitive escaped literal match, never a pattern).
const escapeRegex = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export interface PublicUser {
    id: string;
    name: string;
    email: string;
    phone: string | null;
    role: UserRole;
    status: UserStatus;
    bloodGroup: string | null;
    district: string | null;
    upazila: string | null;
    image: string | null;
    donationCount: number;
    lastDonationAt: Date | null;
}

export interface ListResult {
    data: PublicUser[];
    pagination: { page: number; limit: number; total: number; totalPages: number };
}

// Project a user document to the public profile shape: no password
// hashes, Better Auth records (emailVerified) or internal audit fields.
const toPublicUser = (user: InstanceType<typeof User>): PublicUser => ({
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    phone: user.phone ?? null,
    role: user.role as UserRole,
    status: user.status as UserStatus,
    bloodGroup: user.bloodGroup ?? null,
    district: user.district ?? null,
    upazila: user.upazila ?? null,
    image: user.image ?? null,
    donationCount: user.donationCount,
    lastDonationAt: user.lastDonationAt ?? null,
});

// ---------------------------------------------------------------------------
// Profile (self)
// ---------------------------------------------------------------------------

export const getMe = async (userId: string): Promise<PublicUser> => {
    const user = await User.findById(userId);
    if (!user) {
        throw notFound();
    }
    return toPublicUser(user);
};

export const updateMe = async (userId: string, input: ProfileUpdateInput): Promise<PublicUser> => {
    const user = await User.findById(userId);
    if (!user) {
        throw notFound();
    }
    if (Object.keys(input).length === 0) {
        return toPublicUser(user);
    }
    // Effective-pair check: when this payload touches district or upazila,
    // the resulting combination (provided value, else the stored one) must
    // be a valid dataset pair — a payload changing only one half cannot
    // create a mismatched location (400 VALIDATION_ERROR).
    if (input.district !== undefined || input.upazila !== undefined) {
        const effectiveDistrict = input.district !== undefined ? input.district : (user.district ?? null);
        const effectiveUpazila = input.upazila !== undefined ? input.upazila : (user.upazila ?? null);
        assertLocationPair(effectiveDistrict, effectiveUpazila);
    }
    // Only the permitted profile fields are copied; email, role and status
    // are never editable here.
    const updates: Record<string, unknown> = {};
    if (input.name !== undefined) updates.name = input.name;
    if (input.phone !== undefined) updates.phone = input.phone;
    if (input.bloodGroup !== undefined) updates.bloodGroup = input.bloodGroup;
    if (input.district !== undefined) updates.district = input.district;
    if (input.upazila !== undefined) updates.upazila = input.upazila;
    if (input.imageUrl !== undefined) updates.image = input.imageUrl;
    const updated = await User.findByIdAndUpdate(userId, { $set: updates }, { new: true });
    if (!updated) {
        throw notFound();
    }
    return toPublicUser(updated);
};

// ---------------------------------------------------------------------------
// Admin: list users (search + role/status filters + pagination)
// ---------------------------------------------------------------------------

export const listUsers = async (query: ListQuery): Promise<ListResult> => {
    const filter: Record<string, unknown> = {};
    if (query.role !== undefined) {
        filter.role = query.role;
    }
    if (query.status !== undefined) {
        filter.status = query.status;
    }
    if (query.search !== undefined && query.search.length > 0) {
        const pattern = new RegExp(escapeRegex(query.search), "i");
        filter.$or = [{ name: pattern }, { email: pattern }];
    }
    const total = await User.countDocuments(filter);
    const data = await User.find(filter)
        .sort({ createdAt: -1 })
        .skip((query.page - 1) * query.limit)
        .limit(query.limit);
    return {
        data: data.map(toPublicUser),
        pagination: { page: query.page, limit: query.limit, total, totalPages: Math.ceil(total / query.limit) },
    };
};

// ---------------------------------------------------------------------------
// Admin: role management (BR-03)
// ---------------------------------------------------------------------------

export const updateUserRole = async (
    targetId: string,
    admin: AuthenticatedUser,
    role: UserRole
): Promise<PublicUser> => {
    const target = await User.findById(targetId);
    if (!target) {
        throw notFound();
    }
    if (targetId === admin.id) {
        throw forbidden("You cannot change your own role");
    }
    const updated = await User.findByIdAndUpdate(targetId, { $set: { role } }, { new: true });
    if (!updated) {
        throw notFound();
    }
    return toPublicUser(updated);
};

// ---------------------------------------------------------------------------
// Admin: status management (BR-06; blocked is enforced at the specific
// business action, so authentication still works for blocked users)
// ---------------------------------------------------------------------------

export const updateUserStatus = async (
    targetId: string,
    _admin: AuthenticatedUser,
    status: UserStatus
): Promise<PublicUser> => {
    const target = await User.findById(targetId);
    if (!target) {
        throw notFound();
    }
    const updates: Record<string, unknown> = { status };
    if (status === "blocked") {
        if (target.blockedAt == null) {
            updates.blockedAt = new Date();
        }
    } else {
        updates.blockedAt = null;
    }
    const updated = await User.findByIdAndUpdate(targetId, { $set: updates }, { new: true });
    if (!updated) {
        throw notFound();
    }
    return toPublicUser(updated);
};
