"use client";

import { type FormEvent, useRef, useState } from "react";
import Link from "next/link";
import {
    AlertTriangle,
    Droplet,
    Loader2,
    MapPin,
    Navigation,
    RotateCcw,
    Search,
    ShieldCheck,
    UserX,
} from "lucide-react";
import { Chatbot } from "../home/Chatbot";

type Donor = {
    name: string;
    initials: string;
    bloodGroup: string;
    district: string;
    upazila: string;
};

type SearchState = "empty" | "loading" | "results" | "no-results";

const DISTRICTS = ["Dhaka", "Chattogram", "Rajshahi", "Khulna", "Sylhet", "Rangpur", "Barishal", "Mymensingh"];

const UPAZILAS_BY_DISTRICT: Record<string, string[]> = {
    Dhaka: ["Dhanmondi", "Gulshan", "Mirpur", "Mohammadpur", "Savar", "Uttara"],
    Chattogram: ["Panchlaish", "Kotwali", "Halishahar", "Sitakunda", "Mirsharai"],
    Rajshahi: ["Boalia", "Motihar", "Paba", "Godagari", "Bagha"],
    Khulna: ["Khalishpur", "Sonadanga", "Daulatpur", "Dumuria"],
    Sylhet: ["Sylhet Sadar", "Beanibazar", "Golapganj", "Companiganj"],
    Rangpur: ["Rangpur Sadar", "Gangachhara", "Badarganj", "Mithapukur"],
    Barishal: ["Barishal Sadar", "Babuganj", "Bakerganj", "Banaripara"],
    Mymensingh: ["Mymensingh Sadar", "Trishal", "Bhaluka", "Muktagachha"],
};

const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

// Public-safe donor directory (no email or phone)
const DONORS: Donor[] = [
    { name: "Nadia Rahman", initials: "NR", bloodGroup: "A+", district: "Dhaka", upazila: "Dhanmondi" },
    { name: "Tariqul Islam", initials: "TI", bloodGroup: "O+", district: "Dhaka", upazila: "Mirpur" },
    { name: "Farhana Yasmin", initials: "FY", bloodGroup: "B+", district: "Dhaka", upazila: "Uttara" },
    { name: "Mahmudul Hasan", initials: "MH", bloodGroup: "A+", district: "Dhaka", upazila: "Gulshan" },
    { name: "Sadia Afrin", initials: "SA", bloodGroup: "AB+", district: "Dhaka", upazila: "Savar" },
    { name: "Imran Chowdhury", initials: "IC", bloodGroup: "O-", district: "Chattogram", upazila: "Panchlaish" },
    { name: "Nusrat Jahan", initials: "NJ", bloodGroup: "B+", district: "Chattogram", upazila: "Kotwali" },
    { name: "Rashedul Karim", initials: "RK", bloodGroup: "A-", district: "Chattogram", upazila: "Halishahar" },
    { name: "Tanvir Ahmed", initials: "TA", bloodGroup: "O+", district: "Sylhet", upazila: "Sylhet Sadar" },
    { name: "Mehnaz Begum", initials: "MB", bloodGroup: "B-", district: "Rajshahi", upazila: "Boalia" },
    { name: "Ashraful Alam", initials: "AA", bloodGroup: "A+", district: "Khulna", upazila: "Sonadanga" },
    { name: "Sharmeen Akter", initials: "SK", bloodGroup: "O+", district: "Mymensingh", upazila: "Mymensingh Sadar" },
];

const SKELETON_WIDTHS = [
    ["w-32", "w-40"],
    ["w-28", "w-36"],
    ["w-36", "w-44"],
];

const selectClasses =
    "min-h-[44px] w-full rounded border border-outline-variant bg-surface-container-lowest pl-10 pr-9 py-2.5 text-body-md text-on-surface transition-colors duration-state-change ease-state-change focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none";

export function SearchDonors() {
    const [blood, setBlood] = useState("");
    const [district, setDistrict] = useState("");
    const [upazila, setUpazila] = useState("");
    const [error, setError] = useState(false);
    const [searchState, setSearchState] = useState<SearchState>("empty");
    const [matches, setMatches] = useState<Donor[]>([]);
    const bloodRef = useRef<HTMLSelectElement>(null);

    const upazilas = district ? UPAZILAS_BY_DISTRICT[district] ?? [] : [];

    function selectBlood(value: string) {
        setBlood(value);
        setError(false);
    }

    function selectDistrict(value: string) {
        setDistrict(value);
        setUpazila("");
        setError(false);
    }

    function resetAll() {
        setBlood("");
        setDistrict("");
        setUpazila("");
        setError(false);
        setMatches([]);
        setSearchState("empty");
    }

    function runSearch(event: FormEvent) {
        event.preventDefault();
        if (!blood && !district) {
            setError(true);
            bloodRef.current?.focus();
            return;
        }
        setError(false);
        setSearchState("loading");
        setTimeout(() => {
            const found = DONORS.filter(
                (d) =>
                    (!blood || d.bloodGroup === blood) &&
                    (!district || d.district === district) &&
                    (!upazila || d.upazila === upazila),
            );
            if (found.length === 0) {
                setSearchState("no-results");
                return;
            }
            setMatches(found);
            setSearchState("results");
        }, 350);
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
                                        <option value="">All blood groups</option>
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
                                        value={district}
                                        onChange={(e) => selectDistrict(e.target.value)}
                                        className={selectClasses}
                                    >
                                        <option value="">Select district</option>
                                        {DISTRICTS.map((name) => (
                                            <option key={name} value={name}>
                                                {name}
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
                                    <span className={`font-label text-label-sm ${district ? "text-primary" : "text-on-surface-variant"}`}>
                                        {district ? `In ${district}` : "Select district first"}
                                    </span>
                                </div>
                                <div className="relative flex items-center">
                                    <span aria-hidden="true" className="absolute left-3.5 text-on-surface-variant pointer-events-none flex items-center">
                                        <Navigation className="w-4 h-4" />
                                    </span>
                                    <select
                                        id="search-upazila"
                                        name="upazila"
                                        disabled={!district}
                                        value={upazila}
                                        onChange={(e) => {
                                            setUpazila(e.target.value);
                                            setError(false);
                                        }}
                                        className={`${selectClasses} ${district ? "" : "bg-surface-container-low text-on-surface-variant cursor-not-allowed"}`}
                                    >
                                        <option value="">{district ? `All upazilas in ${district}` : "Choose a district first"}</option>
                                        {upazilas.map((name) => (
                                            <option key={name} value={name}>
                                                {name}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            {/* Search Action */}
                            <div className="lg:col-span-3">
                                <button
                                    type="submit"
                                    className="inline-flex items-center justify-center gap-2 w-full min-h-[44px] px-5 py-2.5 rounded bg-primary text-on-primary font-label text-label-lg transition-colors duration-state-change ease-state-change hover:bg-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 active:scale-[0.98]"
                                >
                                    <Search className="w-4 h-4" aria-hidden="true" />
                                    <span>Search donors</span>
                                </button>
                            </div>

                        </div>

                        {/* Filter Validation Prompt */}
                        {error && (
                            <p role="alert" className="mt-3 font-body text-body-md text-error flex items-center gap-1.5">
                                <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                                <span>Please select a blood group or district before searching.</span>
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
                                Choose a blood group or location above and select Search donors. Matching registered donors will appear here.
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
                    /* 2. Loading State (Shown briefly while fetching results) */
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

                {searchState === "results" && (
                    /* 3. Results Grid State (Shown only after a search with matches) */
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

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                            {matches.map((donor) => (
                                <article
                                    key={donor.name}
                                    className="rounded-md border border-outline-variant bg-surface-container-lowest p-5 flex items-center gap-4 transition-colors duration-state-change ease-state-change hover:border-primary/40"
                                >
                                    <div className="w-12 h-12 rounded-full bg-surface-container-low border border-outline-variant flex items-center justify-center font-title text-title-md text-on-surface shrink-0" aria-hidden="true">
                                        {donor.initials}
                                    </div>
                                    <div className="flex-1 min-w-0 flex flex-col gap-1">
                                        <h3 className="font-title text-title-md text-on-surface truncate">
                                            {donor.name}
                                        </h3>
                                        <p className="font-body text-body-md text-on-surface-variant flex items-center gap-1.5">
                                            <MapPin className="w-3.5 h-3.5 shrink-0 text-on-surface-variant" aria-hidden="true" />
                                            <span className="truncate">{donor.upazila}, {donor.district}</span>
                                        </p>
                                    </div>
                                    <span className="inline-flex items-center justify-center px-3 py-1 rounded-full bg-primary-tint text-primary font-mono text-mono-md shrink-0">
                                        {donor.bloodGroup}
                                    </span>
                                </article>
                            ))}
                        </div>
                    </div>
                )}

                {searchState === "no-results" && (
                    /* 4. No-Results State (Shown when search returns 0 donors) */
                    <div className="max-w-2xl mx-auto rounded-lg border border-outline-variant bg-surface-container-lowest px-6 py-14 sm:py-16 text-center flex flex-col items-center gap-4">
                        <div className="w-14 h-14 rounded-full bg-surface-container-low text-on-surface-variant flex items-center justify-center">
                            <UserX className="w-6 h-6" aria-hidden="true" />
                        </div>
                        <div className="flex flex-col gap-1.5 max-w-md">
                            <h3 className="font-title text-title-lg text-on-surface">
                                No matching donors found
                            </h3>
                            <p className="font-body text-body-md text-on-surface-variant text-pretty">
                                No registered donors matched your selected blood group and location. Try clearing the upazila filter or searching another district.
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
