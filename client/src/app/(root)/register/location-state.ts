// Pure state helpers for the registration location selects — deliberately
// free of React/JSX so the same logic the form runs can be unit-tested
// directly by temporary scripts importing this file.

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

export const initialLocationState: LocationState = {
    district: null,
    upazila: "",
    upazilas: [],
};

export type LocationAction =
    | { type: "districtChanged"; district: DistrictOption }
    | { type: "upazilaLoaded"; upazilas: UpazilaOption[] }
    | { type: "upazilaChanged"; upazila: string };

/**
 * District change always clears the previously selected upazila and its
 * options before the new district's options arrive; a stale upazila response
 * (from a district selected earlier) is ignored.
 */
export const locationReducer = (state: LocationState, action: LocationAction): LocationState => {
    switch (action.type) {
        case "districtChanged":
            return { district: action.district, upazila: "", upazilas: [] };
        case "upazilaLoaded": {
            const current = state.district;
            if (!current || action.upazilas.some((u) => u.districtId !== current.id)) {
                return state; // response for a previously selected district
            }
            return { ...state, upazilas: action.upazilas };
        }
        case "upazilaChanged":
            return { ...state, upazila: action.upazila };
    }
};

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
