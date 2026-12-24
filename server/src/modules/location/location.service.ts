import { DISTRICTS, UPAZILAS } from "../../constants/bangladeshLocations.js";
import type { District, Upazila } from "../../constants/bangladeshLocations.js";
import { AppError } from "../../errors/AppError.js";
import { ERROR_CODES } from "../../constants/errorCodes.js";

// Read-only access to the vendored Bangladesh dataset — the single source of
// truth (constants/bangladeshLocations.ts). No second copy of the data.

const districtNotFound = (): AppError =>
    new AppError(404, "District not found", ERROR_CODES.NOT_FOUND);

export const listDistricts = (): readonly District[] => DISTRICTS;

export const listUpazilasByDistrict = (districtId: string): readonly Upazila[] => {
    const exists = DISTRICTS.some((district) => district.id === districtId);
    if (!exists) {
        throw districtNotFound();
    }
    return UPAZILAS.filter((upazila) => upazila.districtId === districtId);
};
