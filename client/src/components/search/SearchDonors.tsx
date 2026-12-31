"use client";

import { type FormEvent, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
    AlertCircle,
    AlertTriangle,
    Droplet,
    Loader2,
    MapPin,
    Navigation,
    RefreshCw,
    RotateCcw,
    Search,
    ShieldCheck,
    UserX,
} from "lucide-react";
import { publicApiRequest, publicApiRequestPaginated } from "@/lib/api";
import {
    type DistrictOption,
    type UpazilaOption,
    validateLocationSelection,
} from "@/lib/actions/location-state";
import { Chatbot } from "../home/Chatbot";

type PublicDonor = {
    id: string;
    name: string;
    bloodGroup: string | null;
    district: string | null;
    upazila: string | null;
    image: string | null;
    donationCount: number;
    lastDonationAt: string | null;
};

type SearchState = "empty" | "loading" | "results" | "no-results" | "error";

const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

const SKELETON_WIDTHS = [
    ["w-32", "w-40"],
    ["w-28", "w-36"],
    ["w-36", "w-44"],
];

const selectClasses =
    "min-h-[44px] w-full rounded border border-outline-variant bg-surface-container-lowest pl-10 pr-9 py-2.5 text-body-md text-on-surface transition-colors duration-state-change ease-state-change focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 focus-visible:outline-none";

function getInitials(name: string): string {
    const parts = name.trim().split(/\s+/);
    if (!parts[0]) return "D";
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function SearchDonors() {
    const [blood, setBlood] = useState("");
    const [districts, setDistricts] = useState<DistrictOption[]>([]);
    const [selectedDistrict, setSelectedDistrict] = useState<DistrictOption | null>(null);
    const [upazilas, setUpazilas] = useState<UpazilaOption[]>([]);
    const [upazila, setUpazila] = useState("");
    const [loadingDistricts, setLoadingDistricts] = useState(true);
    const [loadingUpazilas, setLoadingUpazilas] = useState(false);

    const [validationError, setValidationError] = useState<string | null>(null);
    const [apiError, setApiError] = useState<string | null>(null);
    const [searchState, setSearchState] = useState<SearchState>("empty");
    const [matches, setMatches] = useState<PublicDonor[]>([]);
    const bloodRef = useRef<HTMLSelectElement>(null);
    const districtRef = useRef<HTMLSelectElement>(null);
    const upazilaRef = useRef<HTMLSelectElement>(null);
    const searchSeqRef = useRef(0);

    // Load official Bangladesh districts once on mount.
    useEffect(() => {
        let cancelled = false;
        publicApiRequest<DistrictOption[]>("/api/v1/locations/districts")
            .then((list) => {
                if (!cancelled) setDistricts(list);
            })
            .catch(() => {
                if (!cancelled) {
                    toast.error("Could not load districts. Please refresh and try again.");
                }
            })
            .finally(() => {
                if (!cancelled) setLoadingDistricts(false);
            });
        return () => {
            cancelled = true;
        };
    }, []);

    // Load upazilas whenever the selected district changes; ignore stale responses.
    useEffect(() => {
        if (!selectedDistrict) return;
        let cancelled = false;
        publicApiRequest<UpazilaOption[]>(
            `/api/v1/locations/districts/${encodeURIComponent(selectedDistrict.id)}/upazilas`,
        )
            .then((list) => {
                if (!cancelled) setUpazilas(list);
            })
            .catch(() => {
                if (!cancelled) {
                    setUpazilas([]);
                    toast.error("Could not load upazilas for the selected district.");
                }
            })
            .finally(() => {
                if (!cancelled) setLoadingUpazilas(false);
            });
        return () => {
            cancelled = true;
        };
    }, [selectedDistrict]);

    function selectBlood(value: string) {
        setBlood(value);
        setValidationError(null);
    }

    function selectDistrict(districtId: string) {
        const picked = districts.find((d) => d.id === districtId) ?? null;
        setSelectedDistrict(picked);
        setUpazila("");
        setUpazilas([]);
        setLoadingUpazilas(Boolean(picked));
        setValidationError(null);
    }

    function resetAll() {
        searchSeqRef.current += 1;
        setBlood("");
        setSelectedDistrict(null);
        setUpazilas([]);
        setUpazila("");
        setLoadingUpazilas(false);
        setValidationError(null);
        setApiError(null);
        setMatches([]);
        setSearchState("empty");
    }

    async function executeSearch() {
        if (!blood) {
            setValidationError("Please select a blood group before searching.");
            bloodRef.current?.focus();
            return;
        }
        const locationError = validateLocationSelection({
            district: selectedDistrict,
            upazila,
            upazilas,
        });
        if (locationError || !selectedDistrict) {
            setValidationError(locationError ?? "Please select a district and upazila before searching.");
            if (!selectedDistrict) {
                districtRef.current?.focus();
            } else {
                upazilaRef.current?.focus();
            }
            return;
        }

        setValidationError(null);
        setApiError(null);
        setSearchState("loading");

        const seq = ++searchSeqRef.current;
        const params = new URLSearchParams({
            bloodGroup: blood.toLowerCase(),
            district: selectedDistrict.name,
            upazila,
            page: "1",
            limit: "100",
        });

        try {
            const { data } = await publicApiRequestPaginated<PublicDonor>(
                `/api/v1/donors/search?${params.toString()}`,
            );
            if (seq !== searchSeqRef.current) return;
            if (data.length === 0) {
                setMatches([]);
                setSearchState("no-results");
                return;
            }
            setMatches(data);
            setSearchState("results");
        } catch (err) {
            if (seq !== searchSeqRef.current) return;
            const message = err instanceof Error ? err.message : "Could not search donors. Please try again.";
            setMatches([]);
            setApiError(message);
            setSearchState("error");
            toast.error(message);
        }
    }

    function runSearch(event: FormEvent) {
        event.preventDefault();
        void executeSearch();
    }

    return (
        <>
            {/* Page Header & Search Filter Card */}
            <section aria-labelledby="search-heading" className="w-full bg-surface-container-lowest border-b border-outline-variant">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12 flex flex-col gap-8">

                    <div className="max-w-2xl flex flex-col gap-2.5">
                        <h1 id="search-heading" className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface text-balance">
                            Search blood donors
                        </h1>
                        <p className="font-body text-body-lg text-on-surface-variant text-pretty">
                            Filter registered voluntary donors by blood group, district, and upazila to find matching support near your hospital.
                        </p>
                    </div>

                    {/* Search Filter Form */}
                    <form onSubmit={runSearch} noValidate className="w-full rounded-lg border border-outline-variant bg-surface p-5 sm:p-6">
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-4 items-end">

                            {/* Blood Group Selector */}
                            <div className="lg:col-span-3 flex flex-col gap-1.5">
                                <label htmlFor="search-blood-group" className="font-label text-label-lg text-on-surface">
                                    Blood group
                                </label>
                                <div className="relative flex items-center">
                                    <span aria-hidden="true" className="absolute left-3.5 text-primary pointer-events-none flex items-center">
                                        <Droplet className="w-4 h-4" />
                                    </span>
                                    <select
                                        id="search-blood-group"
                                        name="bloodGroup"
                                        ref={bloodRef}
                                        value={blood}
                                        onChange={(e) => selectBlood(e.target.value)}
                                        className={selectClasses}
                                    >
                                        <option value="">Select blood group</option>
                                        {BLOOD_GROUPS.map((group) => (
                                            <option key={group} value={group}>
                                                {group}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            {/* District Selector */}
                            <div className="lg:col-span-3 flex flex-col gap-1.5">
                                <label htmlFor="search-district" className="font-label text-label-lg text-on-surface">
                                    District
                                </label>
                                <div className="relative flex items-center">
                                    <span aria-hidden="true" className="absolute left-3.5 text-on-surface-variant pointer-events-none flex items-center">
                                        <MapPin className="w-4 h-4" />
                                    </span>
                                    <select
                                        id="search-district"
                                        name="district"
                                        ref={districtRef}
                                        disabled={loadingDistricts}
                                        value={selectedDistrict?.id ?? ""}
                                        onChange={(e) => selectDistrict(e.target.value)}
                                        className={`${selectClasses} ${loadingDistricts ? "bg-surface-container-low text-on-surface-variant cursor-not-allowed" : ""}`}
                                    >
                                        <option value="">{loadingDistricts ? "Loading districts..." : "Select district"}</option>
                                        {districts.map((d) => (
                                            <option key={d.id} value={d.id}>
                                                {d.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            {/* Upazila Selector (Visually dependent on District) */}
                            <div className="lg:col-span-3 flex flex-col gap-1.5">
                                <div className="flex items-center justify-between gap-2">
                                    <label htmlFor="search-upazila" className="font-label text-label-lg text-on-surface">
                                        Upazila
                                    </label>
                                    <span className={`font-label text-label-sm ${selectedDistrict ? "text-primary" : "text-on-surface-variant"}`}>
                                        {selectedDistrict ? `In ${selectedDistrict.name}` : "Select district first"}
                                    </span>
                                </div>
                                <div className="relative flex items-center">
                                    <span aria-hidden="true" className="absolute left-3.5 text-on-surface-variant pointer-events-none flex items-center">
                                        <Navigation className="w-4 h-4" />
                                    </span>
                                    <select
                                        id="search-upazila"
                                        name="upazila"
                                        ref={upazilaRef}
                                        disabled={!selectedDistrict || loadingUpazilas || upazilas.length === 0}
                                        value={upazila}
                                        onChange={(e) => {
                                            setUpazila(e.target.value);
                                            setValidationError(null);
                                        }}
                                        className={`${selectClasses} ${selectedDistrict && !loadingUpazilas && upazilas.length > 0 ? "" : "bg-surface-container-low text-on-surface-variant cursor-not-allowed"}`}
                                    >
                                        <option value="">
                                            {!selectedDistrict
                                                ? "Choose a district first"
                                                : loadingUpazilas
                                                  ? "Loading upazilas..."
                                                  : `Select upazila in ${selectedDistrict.name}`}
                                        </option>
                                        {upazilas.map((u) => (
                                            <option key={u.id} value={u.name}>
                                                {u.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            {/* Search Action */}
                            <div className="lg:col-span-3">
                                <button
                                    type="submit"
                                    disabled={searchState === "loading"}
                                    className="inline-flex items-center justify-center gap-2 w-full min-h-[44px] px-5 py-2.5 rounded bg-primary text-on-primary font-label text-label-lg transition-colors duration-state-change ease-state-change hover:bg-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed"
                                >
                                    {searchState === "loading" ? (
                                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                                    ) : (
                                        <Search className="w-4 h-4" aria-hidden="true" />
                                    )}
                                    <span>{searchState === "loading" ? "Searching..." : "Search donors"}</span>
                                </button>
                            </div>

                        </div>

                        {/* Filter Validation Prompt */}
                        {validationError && (
                            <p role="alert" className="mt-3 font-body text-body-md text-error flex items-center gap-1.5">
                                <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                                <span>{validationError}</span>
                            </p>
                        )}
                    </form>

                </div>
            </section>

            {/* Donor Results Section */}
            <section aria-labelledby="results-section-heading" className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
                <h2 id="results-section-heading" className="sr-only">Donor search results</h2>

                {searchState === "empty" && (
                    /* 1. Initial Empty State (Shown by default before any search) */
                    <div className="max-w-2xl mx-auto rounded-lg border border-dashed border-outline-variant bg-surface-container-lowest px-6 py-14 sm:py-16 text-center flex flex-col items-center gap-4">
                        <div className="w-14 h-14 rounded-full bg-primary-tint text-primary flex items-center justify-center">
                            <Search className="w-6 h-6" aria-hidden="true" />
                        </div>
                        <div className="flex flex-col gap-1.5 max-w-md">
                            <h3 className="font-title text-title-lg text-on-surface">
                                Start a search to view donors
                            </h3>
                            <p className="font-body text-body-md text-on-surface-variant text-pretty">
                                Choose a blood group, district, and upazila above and select Search donors. Matching registered donors will appear here.
                            </p>
                        </div>
                        <div className="mt-2 inline-flex items-center gap-2 px-3.5 py-2 rounded bg-surface text-on-surface-variant border border-outline-variant">
                            <ShieldCheck className="w-4 h-4 text-secondary shrink-0" aria-hidden="true" />
                            <span className="font-label text-label-sm">
                                Donor email and phone numbers are never shown publicly
                            </span>
                        </div>
                    </div>
                )}

                {searchState === "loading" && (
                    /* 2. Loading State (Shown while fetching results) */
                    <div role="status" aria-live="polite" className="flex flex-col gap-6">
                        <div className="flex items-center gap-2 text-on-surface-variant">
                            <Loader2 className="w-4 h-4 animate-spin text-primary" aria-hidden="true" />
                            <span className="font-body text-body-md">Searching registered donors...</span>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                            {SKELETON_WIDTHS.map(([nameWidth, locationWidth]) => (
                                <div key={nameWidth} className="rounded-md border border-outline-variant bg-surface-container-lowest p-5 flex items-center gap-4">
                                    <div className="w-12 h-12 rounded-full bg-surface-container shrink-0" />
                                    <div className="flex-1 flex flex-col gap-2">
                                        <div className={`h-4 ${nameWidth} rounded bg-surface-container`} />
                                        <div className={`h-3.5 ${locationWidth} rounded bg-surface-container-low`} />
                                    </div>
                                    <div className="h-7 w-11 rounded-full bg-surface-container-low shrink-0" />
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {searchState === "error" && (
                    /* 3. Error State */
                    <div role="alert" className="max-w-2xl mx-auto rounded-lg border border-outline-variant bg-surface-container-lowest px-6 py-14 sm:py-16 text-center flex flex-col items-center gap-4">
                        <div className="w-14 h-14 rounded-full bg-error-container text-on-error-container flex items-center justify-center">
                            <AlertCircle className="w-6 h-6" aria-hidden="true" />
                        </div>
                        <div className="flex flex-col gap-1.5 max-w-md">
                            <h3 className="font-title text-title-lg text-on-surface">
                                Could not search donors
                            </h3>
                            <p className="font-body text-body-md text-on-surface-variant text-pretty">
                                {apiError ?? "Something went wrong while searching for donors. Please try again."}
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => void executeSearch()}
                            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        >
                            <RefreshCw className="w-4 h-4" aria-hidden="true" />
                            <span>Try again</span>
                        </button>
                    </div>
                )}

                {searchState === "results" && (
                    /* 4. Results Grid State (Shown only after a search with matches) */
                    <div className="flex flex-col gap-6">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <p className="font-title text-title-md text-on-surface tabular-nums">
                                {matches.length} matching {matches.length === 1 ? "donor" : "donors"} found
                            </p>
                            <button
                                type="button"
                                onClick={resetAll}
                                className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded border border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low font-label text-label-lg transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                            >
                                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                                <span>Reset search</span>
                            </button>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 items-stretch">
                            {matches.map((donor) => (
                                <article
                                    key={donor.id}
                                    className="h-full rounded-md border border-outline-variant bg-surface-container-lowest p-5 flex items-center gap-4 transition-colors duration-state-change ease-state-change hover:border-primary/40"
                                >
                                    {donor.image ? (
                                        // eslint-disable-next-line @next/next/no-img-element
                                        <img
                                            src={donor.image}
                                            alt={donor.name}
                                            className="w-12 h-12 rounded-full object-cover border border-outline-variant shrink-0"
                                        />
                                    ) : (
                                        <div className="w-12 h-12 rounded-full bg-surface-container-low border border-outline-variant flex items-center justify-center font-title text-title-md text-on-surface shrink-0" aria-hidden="true">
                                            {getInitials(donor.name)}
                                        </div>
                                    )}
                                    <div className="flex-1 min-w-0 flex flex-col gap-1">
                                        <h3 className="font-title text-title-md text-on-surface truncate">
                                            {donor.name}
                                        </h3>
                                        <p className="font-body text-body-md text-on-surface-variant flex items-center gap-1.5">
                                            <MapPin className="w-3.5 h-3.5 shrink-0 text-on-surface-variant" aria-hidden="true" />
                                            <span className="truncate">
                                                {[donor.upazila, donor.district].filter(Boolean).join(", ") || "Location unavailable"}
                                            </span>
                                        </p>
                                    </div>
                                    <span className="inline-flex items-center justify-center px-3 py-1 rounded-full bg-primary-tint text-primary font-mono text-mono-md shrink-0">
                                        {donor.bloodGroup ? donor.bloodGroup.toUpperCase() : "—"}
                                    </span>
                                </article>
                            ))}
                        </div>
                    </div>
                )}

                {searchState === "no-results" && (
                    /* 5. No-Results State (Shown when search returns 0 donors) */
                    <div className="max-w-2xl mx-auto rounded-lg border border-outline-variant bg-surface-container-lowest px-6 py-14 sm:py-16 text-center flex flex-col items-center gap-4">
                        <div className="w-14 h-14 rounded-full bg-surface-container-low text-on-surface-variant flex items-center justify-center">
                            <UserX className="w-6 h-6" aria-hidden="true" />
                        </div>
                        <div className="flex flex-col gap-1.5 max-w-md">
                            <h3 className="font-title text-title-lg text-on-surface">
                                No matching donors found
                            </h3>
                            <p className="font-body text-body-md text-on-surface-variant text-pretty">
                                No registered donors matched your selected blood group and location. Try searching a different upazila or district.
                            </p>
                        </div>
                        <div className="flex flex-wrap items-center justify-center gap-3 mt-1">
                            <button
                                type="button"
                                onClick={resetAll}
                                className="inline-flex items-center justify-center min-h-[44px] px-4 py-2.5 rounded border border-outline-variant bg-surface-container-lowest text-on-surface font-label text-label-lg hover:bg-surface-container-low transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                            >
                                <span>Clear filters</span>
                            </button>
                            <Link
                                href="/donation-requests"
                                className="inline-flex items-center justify-center min-h-[44px] px-4 py-2.5 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                            >
                                <span>View donation requests</span>
                            </Link>
                        </div>
                    </div>
                )}

            </section>

            {/* Floating DropBuddy AI Blood Donation Chatbot */}
            <Chatbot />
        </>
    );
}
