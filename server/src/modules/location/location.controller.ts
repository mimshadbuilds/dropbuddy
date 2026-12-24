import { Request, Response } from "express";
import { catchAsync } from "../../utils/catchAsync.js";
import { sendResponse } from "../../utils/sendResponse.js";
import { listDistricts, listUpazilasByDistrict } from "./location.service.js";

// GET /locations/districts — public, read-only district list.
const getDistricts = catchAsync(async (req: Request, res: Response): Promise<void> => {
    sendResponse(res, {
        statusCode: 200,
        message: "Districts retrieved",
        data: listDistricts(),
    });
});

// GET /locations/districts/:districtId/upazilas — public, upazilas of one
// district (404 NOT_FOUND for an unknown district id).
const getUpazilas = catchAsync(async (req: Request, res: Response): Promise<void> => {
    const { districtId } = req.validated?.params as { districtId: string };
    sendResponse(res, {
        statusCode: 200,
        message: "Upazilas retrieved",
        data: listUpazilasByDistrict(districtId),
    });
});

export const LocationController = { getDistricts, getUpazilas };
