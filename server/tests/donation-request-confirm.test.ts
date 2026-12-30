import { describe, it, expect, beforeEach, spyOn } from "bun:test";
import { AppError } from "../src/errors/AppError.js";
import { ERROR_CODES } from "../src/constants/errorCodes.js";
import { DonationRequest } from "../src/modules/donationRequest/donationRequest.model.js";
import { confirm } from "../src/modules/donationRequest/donationRequest.service.js";
import type { AuthenticatedUser } from "../src/types/express.js";

const REQUEST_ID = "6b2f6be67512a22c4bbb9e01";
const REQUESTER_ID = "6b2f6be67512a22c4bbb9e10";
const DONOR_ONE_ID = "6b2f6be67512a22c4bbb9e20";
const DONOR_TWO_ID = "6b2f6be67512a22c4bbb9e30";

const makeUser = (id: string, role: AuthenticatedUser["role"] = "donor"): AuthenticatedUser => ({
    id,
    name: "Test User",
    email: `${id}@example.com`,
    phone: null,
    role,
    status: "active",
    bloodGroup: "O+",
    district: "Dhaka",
    upazila: "Dhanmondi",
    image: null,
});

interface FakeRequest {
    _id: { toString(): string };
    requesterId: { toString(): string };
    status: "pending" | "inprogress" | "done" | "canceled";
    confirmedById: string | null;
    confirmedAt: Date | null;
}

let currentRequest: FakeRequest;
let lastFilter: Record<string, any> | null = null;

const same = (a: unknown, b: unknown): boolean => String(a) === String(b);

describe("donationRequest.service confirm()", () => {
    beforeEach(() => {
        lastFilter = null;
        currentRequest = {
            _id: { toString: () => REQUEST_ID },
            requesterId: { toString: () => REQUESTER_ID },
            status: "pending",
            confirmedById: null,
            confirmedAt: null,
        };

        spyOn(DonationRequest, "findById").mockImplementation(((id: any) =>
            Promise.resolve(same(id, REQUEST_ID) ? currentRequest : null)) as any);

        spyOn(DonationRequest, "findOneAndUpdate").mockImplementation(((filter: any, update: any) => {
            lastFilter = filter;
            const matchesId = same(filter._id, currentRequest._id);
            const matchesStatus = currentRequest.status === filter.status;
            const neUserId = filter.requesterId?.$ne;
            const matchesRequester = neUserId !== undefined && !same(currentRequest.requesterId, neUserId);

            if (!matchesId || !matchesStatus || !matchesRequester) {
                return Promise.resolve(null);
            }

            currentRequest.status = update.$set.status;
            currentRequest.confirmedById = update.$set.confirmedById;
            currentRequest.confirmedAt = update.$set.confirmedAt;
            return Promise.resolve(currentRequest);
        }) as any);
    });

    it("allows a different authenticated donor to confirm a pending request and filters requesterId against user.id", async () => {
        const donorOne = makeUser(DONOR_ONE_ID);
        const updated = await confirm(REQUEST_ID, donorOne);

        expect(updated.status).toBe("inprogress");
        expect(updated.confirmedById).toBe(DONOR_ONE_ID);
        expect(lastFilter).toEqual({
            _id: currentRequest._id,
            status: "pending",
            requesterId: { $ne: DONOR_ONE_ID },
        });
    });

    it("rejects the requester's own confirmation with 403 FORBIDDEN", async () => {
        const requester = makeUser(REQUESTER_ID);

        try {
            await confirm(REQUEST_ID, requester);
            throw new Error("Self-confirmation should have been rejected");
        } catch (error) {
            expect(error).toBeInstanceOf(AppError);
            expect((error as AppError).statusCode).toBe(403);
            expect((error as AppError).code).toBe(ERROR_CODES.FORBIDDEN);
        }
        expect(currentRequest.status).toBe("pending");
    });

    it("rejects a second donor when the request has already been confirmed (409 REQUEST_ALREADY_TAKEN)", async () => {
        const donorOne = makeUser(DONOR_ONE_ID);
        const donorTwo = makeUser(DONOR_TWO_ID);

        await confirm(REQUEST_ID, donorOne);

        try {
            await confirm(REQUEST_ID, donorTwo);
            throw new Error("Second confirmation should have been rejected");
        } catch (error) {
            expect(error).toBeInstanceOf(AppError);
            expect((error as AppError).statusCode).toBe(409);
            expect((error as AppError).code).toBe(ERROR_CODES.REQUEST_ALREADY_TAKEN);
        }
        expect(currentRequest.status).toBe("inprogress");
        expect(currentRequest.confirmedById).toBe(DONOR_ONE_ID);
    });
});
