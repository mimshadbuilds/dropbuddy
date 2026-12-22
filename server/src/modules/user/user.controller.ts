import { Request, Response } from "express";
import { catchAsync } from "../../utils/catchAsync.js";
import { sendResponse } from "../../utils/sendResponse.js";
import { getMe, updateMe, listUsers, updateUserRole, updateUserStatus } from "./user.service.js";
import type { AuthenticatedUser } from "../../types/express.js";
import type { ProfileUpdateInput, ListQuery, RoleUpdateInput, StatusUpdateInput } from "./user.validation.js";

const getMeHandler = catchAsync(async (req: Request, res: Response): Promise<void> => {
    const user = req.user as AuthenticatedUser;
    const profile = await getMe(user.id);
    sendResponse(res, {
        statusCode: 200,
        message: "Profile retrieved",
        data: profile,
    });
});

const updateMeHandler = catchAsync(async (req: Request, res: Response): Promise<void> => {
    const user = req.user as AuthenticatedUser;
    const body = req.validated?.body as ProfileUpdateInput | undefined;
    const profile = await updateMe(user.id, body ?? {});
    sendResponse(res, {
        statusCode: 200,
        message: "Profile updated",
        data: profile,
    });
});

const listUsersHandler = catchAsync(async (req: Request, res: Response): Promise<void> => {
    const query = req.validated?.query as ListQuery;
    const result = await listUsers(query);
    sendResponse(res, {
        statusCode: 200,
        message: "Users retrieved",
        data: result.data,
        pagination: result.pagination,
    });
});

const updateUserRoleHandler = catchAsync(async (req: Request, res: Response): Promise<void> => {
    const id = (req.validated?.params as { id: string } | undefined)?.id as string;
    const body = req.validated?.body as RoleUpdateInput;
    const user = req.user as AuthenticatedUser;
    const updated = await updateUserRole(id, user, body.role);
    sendResponse(res, {
        statusCode: 200,
        message: "User role updated",
        data: updated,
    });
});

const updateUserStatusHandler = catchAsync(async (req: Request, res: Response): Promise<void> => {
    const id = (req.validated?.params as { id: string } | undefined)?.id as string;
    const body = req.validated?.body as StatusUpdateInput;
    const user = req.user as AuthenticatedUser;
    const updated = await updateUserStatus(id, user, body.status);
    sendResponse(res, {
        statusCode: 200,
        message: "User status updated",
        data: updated,
    });
});

export const UserController = {
    getMe: getMeHandler,
    updateMe: updateMeHandler,
    listUsers: listUsersHandler,
    updateUserRole: updateUserRoleHandler,
    updateUserStatus: updateUserStatusHandler,
};
