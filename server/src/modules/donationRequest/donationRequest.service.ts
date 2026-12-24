import { DonationRequest } from "./donationRequest.model.js";
import { AppError } from "../../errors/AppError.js";
import { ERROR_CODES } from "../../constants/errorCodes.js";
import { assertLocationPair } from "../../utils/locationValidation.js";
import type { AuthenticatedUser } from "../../types/express.js";
import type { CreateRequestInput } from "./donationRequest.validation.js";

const notFound = (): AppError => new AppError(404, "Request not found", ERROR_CODES.NOT_FOUND);
const forbidden = (message: string): AppError =>
    new AppError(403, message, ERROR_CODES.FORBIDDEN);
const invalidTransition = (): AppError =>
    new AppError(409, "Invalid status transition", ERROR_CODES.INVALID_TRANSITION);

const findRequestOrThrow = async (id: string) => {
    const request = await DonationRequest.findById(id);
    if (!request) {
        throw notFound();
    }
    return request;
};

const isOwner = (request: { requesterId: unknown }, user: AuthenticatedUser): boolean =>
    (request.requesterId as { toString(): string }).toString() === user.id;

// ---------------------------------------------------------------------------
// Creation
// ---------------------------------------------------------------------------

export const create = async (
    input: CreateRequestInput,
    user: AuthenticatedUser
): Promise<InstanceType<typeof DonationRequest>> => {
    if (user.status === "blocked") {
        throw new AppError(403, "Blocked users cannot create requests", ERROR_CODES.ACCOUNT_BLOCKED);
    }
    if (user.role !== "donor" && user.role !== "volunteer") {
        throw forbidden("You do not have permission to create requests");
    }
    return DonationRequest.create({ ...input, requesterId: user.id, status: "pending" });
};

// ---------------------------------------------------------------------------
// Listings (public available / own / confirmed / manage)
// ---------------------------------------------------------------------------

export interface AvailableQuery {
    page: number;
    limit: number;
    bloodGroup?: string;
}

export interface PaginationQuery {
    page: number;
    limit: number;
}

export interface ManageQuery extends PaginationQuery {
    status?: "pending" | "inprogress" | "done" | "canceled";
}

const paginate = async (filter: Record<string, unknown>, page: number, limit: number) => {
    const total = await DonationRequest.countDocuments(filter);
    const data = await DonationRequest.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean();
    return {
        data,
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
};

export const listAvailable = async (query: AvailableQuery) => {
    const filter: Record<string, unknown> = { status: "pending" };
    if (query.bloodGroup !== undefined) {
        filter.bloodGroup = query.bloodGroup;
    }
    return paginate(filter, query.page, query.limit);
};

export const listMine = async (userId: string, query: PaginationQuery) => {
    return paginate({ requesterId: userId }, query.page, query.limit);
};

export const listConfirmed = async (userId: string, query: PaginationQuery) => {
    return paginate({ confirmedById: userId }, query.page, query.limit);
};

export const listManage = async (query: ManageQuery) => {
    const filter: Record<string, unknown> = {};
    if (query.status !== undefined) {
        filter.status = query.status;
    }
    return paginate(filter, query.page, query.limit);
};

// ---------------------------------------------------------------------------
// Single request retrieval (guest access restricted to pending)
// ---------------------------------------------------------------------------

export const getById = async (
    id: string,
    user?: AuthenticatedUser
): Promise<InstanceType<typeof DonationRequest>> => {
    const request = await findRequestOrThrow(id);
    if (request.status !== "pending") {
        if (!user) {
            throw notFound();
        }
        if (!isOwner(request, user) && user.role !== "volunteer" && user.role !== "admin") {
            throw notFound();
        }
    }
    return request;
};

// ---------------------------------------------------------------------------
// Edit / delete (owner donors and admins only; foreign access -> 404)
// ---------------------------------------------------------------------------

export const update = async (
    id: string,
    user: AuthenticatedUser,
    input: Record<string, unknown>
): Promise<InstanceType<typeof DonationRequest>> => {
    const request = await findRequestOrThrow(id);
    const isAdmin = user.role === "admin";
    const requestOwner = isOwner(request, user);
    if (!isAdmin && !requestOwner) {
        throw notFound();
    }
    if (Object.keys(input).length === 0) {
        return request;
    }
    // Effective-pair check: when this payload touches district or upazila,
    // the resulting combination (provided value, else the stored one) must
    // be a valid dataset pair — a payload changing only one half cannot
    // create a mismatched location (400 VALIDATION_ERROR).
    if (input.district !== undefined || input.upazila !== undefined) {
        const effectiveDistrict =
            input.district !== undefined
                ? (input.district as string | null)
                : ((request.district as string | null | undefined) ?? null);
        const effectiveUpazila =
            input.upazila !== undefined
                ? (input.upazila as string | null)
                : ((request.upazila as string | null | undefined) ?? null);
        assertLocationPair(effectiveDistrict, effectiveUpazila);
    }
    const updated = await DonationRequest.findByIdAndUpdate(id, { $set: input }, { new: true });
    if (!updated) {
        throw notFound();
    }
    return updated;
};

export const remove = async (id: string, user: AuthenticatedUser): Promise<void> => {
    const request = await findRequestOrThrow(id);
    if (!(user.role === "admin" || isOwner(request, user))) {
        throw notFound();
    }
    await DonationRequest.findByIdAndDelete(id);
};

// ---------------------------------------------------------------------------
// Confirmation (atomic reservation; never confirm one's own request)
// ---------------------------------------------------------------------------

export const confirm = async (
    id: string,
    user: AuthenticatedUser
): Promise<InstanceType<typeof DonationRequest>> => {
    const request = await findRequestOrThrow(id);
    if (isOwner(request, user)) {
        throw new AppError(403, "Users cannot confirm their own request", ERROR_CODES.FORBIDDEN);
    }

    // Single conditional update: status must be 'pending' and the requester
    // must not be the caller (AP-08: no self-confirmation). `request.requesterId`
    // is an ObjectId, so the $ne comparison is type-correct.
    const updated = await DonationRequest.findOneAndUpdate(
        { _id: request._id, status: "pending", requesterId: { $ne: request.requesterId } },
        { $set: { status: "inprogress", confirmedById: user.id, confirmedAt: new Date() } },
        { new: true }
    );

    if (!updated) {
        // Re-read to distinguish "missing" (404) from "already taken" (409).
        await findRequestOrThrow(id);
        throw new AppError(409, "Request is already taken", ERROR_CODES.REQUEST_ALREADY_TAKEN);
    }
    return updated;
};

// ---------------------------------------------------------------------------
// Status transitions (pending/inprogress -> done|canceled)
// ---------------------------------------------------------------------------

export const changeStatus = async (
    id: string,
    user: AuthenticatedUser,
    status: "done" | "canceled"
): Promise<InstanceType<typeof DonationRequest>> => {
    const request = await findRequestOrThrow(id);
    if (request.status === "done" || request.status === "canceled") {
        throw invalidTransition();
    }
    if (user.role === "donor") {
        // Owner (donor) may act only on their own request, only while `pending`,
        // and only to `canceled` (docs/backend-architecture.md §6.1 state diagram:
        // pending --> canceled may be owner-initiated; done is volunteer/admin only).
        if (!isOwner(request, user)) {
            throw notFound();
        }
        if (request.status !== "pending" || status !== "canceled") {
            throw invalidTransition();
        }
    }
    const result = await DonationRequest.updateOne(
        { _id: request._id, status: { $in: ["pending", "inprogress"] } },
        { $set: { status } }
    );
    if (result.modifiedCount === 0) {
        throw invalidTransition();
    }
    return findRequestOrThrow(id);
};
