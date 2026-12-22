import { Response } from "express";

export interface Pagination {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
}

export interface ApiResponsePayload<T> {
    statusCode: number;
    message: string;
    data: T;
    pagination?: Pagination;
}

/**
 * Sends the approved success envelope (docs/api-design.md §2.1):
 * { success: true, message, data, pagination? } — pagination key per AP-10.
 */
export const sendResponse = <T>(res: Response, payload: ApiResponsePayload<T>): void => {
    const { statusCode, message, data, pagination } = payload;

    res.status(statusCode).json({
        success: true,
        message,
        data,
        ...(pagination !== undefined ? { pagination } : {}),
    });
};
