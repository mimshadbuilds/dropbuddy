import { Request, Response } from "express";
import { catchAsync } from "../../utils/catchAsync.js";
import { sendResponse } from "../../utils/sendResponse.js";
import {
    create,
    listAvailable,
    listConfirmed,
    listManage,
    listMine,
    getById,
    update,
    remove,
    confirm,
    changeStatus,
} from "./donationRequest.service.js";
import type { AuthenticatedUser } from "../../types/express.js";
import type { CreateRequestInput } from "./donationRequest.validation.js";
import type { AvailableQuery, PaginationQuery, ManageQuery } from "./donationRequest.service.js";

const listAvailableHandler = catchAsync(async (req: Request, res: Response): Promise<void> => {
    const query = req.validated?.query as AvailableQuery;
    const result = await listAvailable(query);
    sendResponse(res, {
        statusCode: 200,
        message: "Requests retrieved",
        data: result.data,
        pagination: result.pagination,
    });
});

const listMineHandler = catchAsync(async (req: Request, res: Response): Promise<void> => {
    const user = req.user as AuthenticatedUser;
    const query = req.validated?.query as PaginationQuery;
    const result = await listMine(user.id, query);
    sendResponse(res, {
        statusCode: 200,
        message: "Requests retrieved",
        data: result.data,
        pagination: result.pagination,
    });
});

const listConfirmedHandler = catchAsync(async (req: Request, res: Response): Promise<void> => {
    const user = req.user as AuthenticatedUser;
    const query = req.validated?.query as PaginationQuery;
    const result = await listConfirmed(user.id, query);
    sendResponse(res, {
        statusCode: 200,
        message: "Requests retrieved",
        data: result.data,
        pagination: result.pagination,
    });
});

const listManageHandler = catchAsync(async (req: Request, res: Response): Promise<void> => {
    const query = req.validated?.query as ManageQuery;
    const result = await listManage(query);
    sendResponse(res, {
        statusCode: 200,
        message: "Requests retrieved",
        data: result.data,
        pagination: result.pagination,
    });
});

const getByIdHandler = catchAsync(async (req: Request, res: Response): Promise<void> => {
    const id = (req.validated?.params as { id: string } | undefined)?.id as string;
    const request = await getById(id, req.user);
    sendResponse(res, {
        statusCode: 200,
        message: "Request retrieved",
        data: request,
    });
});

const createHandler = catchAsync(async (req: Request, res: Response): Promise<void> => {
    const body = req.validated?.body as CreateRequestInput;
    const user = req.user as AuthenticatedUser;
    const created = await create(body, user);
    sendResponse(res, {
        statusCode: 201,
        message: "Request created",
        data: created,
    });
});

const updateHandler = catchAsync(async (req: Request, res: Response): Promise<void> => {
    const id = (req.validated?.params as { id: string } | undefined)?.id as string;
    const input = req.validated?.body as Record<string, unknown> | undefined;
    const user = req.user as AuthenticatedUser;
    const updated = await update(id, user, input ?? {});
    sendResponse(res, {
        statusCode: 200,
        message: "Request updated",
        data: updated,
    });
});

const removeHandler = catchAsync(async (req: Request, res: Response): Promise<void> => {
    const id = (req.validated?.params as { id: string } | undefined)?.id as string;
    const user = req.user as AuthenticatedUser;
    await remove(id, user);
    sendResponse(res, {
        statusCode: 200,
        message: "Request deleted",
        data: null,
    });
});

const confirmHandler = catchAsync(async (req: Request, res: Response): Promise<void> => {
    const id = (req.validated?.params as { id: string } | undefined)?.id as string;
    const user = req.user as AuthenticatedUser;
    const updated = await confirm(id, user);
    sendResponse(res, {
        statusCode: 200,
        message: "Request confirmed",
        data: updated,
    });
});

const updateStatusHandler = catchAsync(async (req: Request, res: Response): Promise<void> => {
    const id = (req.validated?.params as { id: string } | undefined)?.id as string;
    const status = (req.validated?.body as { status: "done" | "canceled" } | undefined)?.status;
    const user = req.user as AuthenticatedUser;
    const updated = await changeStatus(id, user, status as "done" | "canceled");
    sendResponse(res, {
        statusCode: 200,
        message: "Request status updated",
        data: updated,
    });
});

export const DonationRequestController = {
    listAvailable: listAvailableHandler,
    listMine: listMineHandler,
    listConfirmed: listConfirmedHandler,
    listManage: listManageHandler,
    getById: getByIdHandler,
    create: createHandler,
    update: updateHandler,
    remove: removeHandler,
    confirm: confirmHandler,
    updateStatus: updateStatusHandler,
};
