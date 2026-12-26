"use client";

import { FormEvent, useEffect, useReducer, useState } from "react";
import { authClient } from "../../app/lib/auth-client";
import {
    type DistrictOption,
    initialLocationState,
    locationReducer,
    validateLocationSelection,
} from "../../lib/actions/location-state";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8080";

interface Envelope<T> {
    success: boolean;
    message: string;
    data: T;
}

export function RegisterForm() {
    const [location, dispatch] = useReducer(locationReducer, initialLocationState);
    const [districts, setDistricts] = useState<DistrictOption[]>([]);
    const [locationError, setLocationError] = useState<string | null>(null);

    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [formError, setFormError] = useState<string | null>(null);
    const [submitted, setSubmitted] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    // 1. Load the district list once when the form mounts.
    useEffect(() => {
        let cancelled = false;
        (async () => {
            try {
                const res = await fetch(`${API_BASE}/api/v1/locations/districts`);
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                const body = (await res.json()) as Envelope<DistrictOption[]>;
                if (!cancelled) setDistricts(body.data ?? []);
            } catch {
                if (!cancelled) {
                    setLocationError("Could not load districts — is the API running?");
                }
            }
        })();
        return () => {
            cancelled = true;
        };
    }, []);

    // 3. Fetch the selected district's upazilas whenever the district
    //    changes (the reducer has already cleared the previous upazila).
    useEffect(() => {
        const district = location.district;
        if (!district) return;
        const controller = new AbortController();
        (async () => {
            try {
                const res = await fetch(
                    `${API_BASE}/api/v1/locations/districts/${district.id}/upazilas`,
                    { signal: controller.signal },
                );
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                const body = (await res.json()) as Envelope<
                    { id: string; districtId: string; name: string }[]
                >;
                dispatch({ type: "upazilaLoaded", upazilas: body.data ?? [] });
                setLocationError(null);
            } catch {
                if (!controller.signal.aborted) {
                    setLocationError("Could not load upazilas for the selected district.");
                }
            }
        })();
        return () => controller.abort();
    }, [location.district]);

    const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setFormError(null);
        setSubmitted(false);

        const selectionError = validateLocationSelection(location);
        if (selectionError) {
            setFormError(selectionError);
            return;
        }
        if (!name.trim() || !email.trim() || !password) {
            setFormError("Name, email and password are required.");
            return;
        }
        if (!location.district) return; // unreachable — narrows the type below

        setSubmitting(true);
        try {
            // The sign-up request carries both location values.
            const { error } = await authClient.signUp.email({
                name: name.trim(),
                email: email.trim(),
                password,
                district: location.district.name,
                upazila: location.upazila,
            });
            if (error) {
                setFormError(error.message ?? "Registration failed.");
                return;
            }
            setSubmitted(true);
        } catch {
            setFormError("Registration failed. Please try again.");
        } finally {
            setSubmitting(false);
        }
    };

    if (submitted) {
        return (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-6 text-center">
                <h1 className="text-xl font-semibold text-emerald-900">
                    Registration complete
                </h1>
                <p className="mt-2 text-sm text-emerald-800">
                    Your donor account has been created for{" "}
                    <span className="font-medium">{location.district?.name}</span> /{" "}
                    <span className="font-medium">{location.upazila}</span>.
                </p>
            </div>
        );
    }

    const inputClass =
        "w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 " +
        "placeholder:text-gray-400 focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-200";
    const labelClass = "block text-sm font-medium text-gray-700";

    return (
        <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
            <h1 className="text-xl font-semibold text-gray-900">Create an account</h1>
            <p className="mt-1 text-sm text-gray-500">
                Register to view and confirm blood donation requests.
            </p>

            <form onSubmit={onSubmit} className="mt-6 space-y-4" noValidate={false}>
                <div>
                    <label htmlFor="name" className={labelClass}>
                        Full name
                    </label>
                    <input
                        id="name"
                        type="text"
                        autoComplete="name"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className={`mt-1 ${inputClass}`}
                    />
                </div>

                <div>
                    <label htmlFor="email" className={labelClass}>
                        Email
                    </label>
                    <input
                        id="email"
                        type="email"
                        autoComplete="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className={`mt-1 ${inputClass}`}
                    />
                </div>

                <div>
                    <label htmlFor="password" className={labelClass}>
                        Password
                    </label>
                    <input
                        id="password"
                        type="password"
                        autoComplete="new-password"
                        required
                        minLength={8}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className={`mt-1 ${inputClass}`}
                    />
                </div>

                <div>
                    <label htmlFor="district" className={labelClass}>
                        District
                    </label>
                    <select
                        id="district"
                        required
                        value={location.district?.id ?? ""}
                        onChange={(e) => {
                            const district = districts.find((d) => d.id === e.target.value);
                            // Selecting a district clears the previous upazila.
                            if (district) dispatch({ type: "districtChanged", district });
                        }}
                        className={`mt-1 ${inputClass}`}
                    >
                        <option value="" disabled>
                            Select district
                        </option>
                        {districts.map((d) => (
                            <option key={d.id} value={d.id}>
                                {d.name}
                            </option>
                        ))}
                    </select>
                    {locationError && (
                        <p className="mt-1 text-xs text-red-600">{locationError}</p>
                    )}
                </div>

                <div>
                    <label htmlFor="upazila" className={labelClass}>
                        Upazila
                    </label>
                    <select
                        id="upazila"
                        required
                        disabled={!location.district || location.upazilas.length === 0}
                        value={location.upazila}
                        onChange={(e) =>
                            dispatch({ type: "upazilaChanged", upazila: e.target.value })
                        }
                        className={`mt-1 ${inputClass} disabled:bg-gray-100 disabled:text-gray-400`}
                    >
                        <option value="" disabled>
                            {location.district ? "Select upazila" : "Select a district first"}
                        </option>
                        {location.upazilas.map((u) => (
                            <option key={u.id} value={u.name}>
                                {u.name}
                            </option>
                        ))}
                    </select>
                </div>

                {formError && (
                    <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
                        {formError}
                    </p>
                )}

                <button
                    type="submit"
                    disabled={submitting}
                    className="w-full rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-300 disabled:cursor-not-allowed disabled:opacity-60"
                >
                    {submitting ? "Creating account…" : "Register"}
                </button>
            </form>
        </div>
    );
}
