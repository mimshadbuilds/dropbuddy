import { Request, Response } from "express";
import { catchAsync } from "../../utils/catchAsync.js";
import { sendResponse } from "../../utils/sendResponse.js";
import { searchDonors } from "./donorSearch.service.js";
import type { DonorSearchQuery } from "./donorSearch.validation.js";

// GET /donors/search — public donor search (assignment requirement).
const search = catchAsync(async (req: Request, res: Response): Promise<void> => {
    const query = req.validated?.query as DonorSearchQuery;
    const result = await searchDonors(query);
    sendResponse(res, {
        statusCode: 200,
        message: "Donors retrieved",
        data: result.data,
        pagination: result.pagination,
    });
});

export const DonorSearchController = { search };
