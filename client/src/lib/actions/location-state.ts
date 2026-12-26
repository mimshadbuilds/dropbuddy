// Shared location types and validation for the registration form —
// deliberately free of React/JSX so the same logic the form runs can be
// unit-tested directly by temporary scripts importing this file.

export interface DistrictOption {
    id: string;
    name: string;
}

export interface UpazilaOption {
    id: string;
    districtId: string;
    name: string;
}

export interface LocationState {
    /** Currently selected district (null before the first selection). */
    district: DistrictOption | null;
    /** Selected upazila NAME — the value submitted to Better Auth sign-up. */
    upazila: string;
    /** Upazila options fetched for the currently selected district. */
    upazilas: UpazilaOption[];
}

/**
 * Validates the location selection before submit: both values supplied and
 * the chosen upazila belongs to the chosen district (it must be one of the
 * options fetched for exactly that district). Returns an error message or
 * null when valid.
 */
export const validateLocationSelection = (state: LocationState): string | null => {
    if (!state.district) return "Please select your district.";
    if (!state.upazila) return "Please select your upazila.";
    if (!state.upazilas.some((u) => u.name === state.upazila)) {
        return "The selected upazila does not belong to the selected district.";
    }
    return null;
};
