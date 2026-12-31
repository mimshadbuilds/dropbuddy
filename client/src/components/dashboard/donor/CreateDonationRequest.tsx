"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ArrowLeft, Check, Loader2, Send } from "lucide-react";
import { useSession } from "@/app/lib/auth-client";
import { ApiError, apiRequest, publicApiRequest } from "@/lib/api";
import {
    type DistrictOption,
    type UpazilaOption,
    validateLocationSelection,
} from "@/lib/actions/location-state";

const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

const REQUIRED_FIELDS = [
    "recipient-name",
    "recipient-phone",
    "blood-group",
    "recipient-district",
    "recipient-upazila",
    "hospital-name",
    "full-address",
    "donation-date",
    "donation-time",
    "request-message",
];

const EMPTY_VALUES: Record<string, string> = {
    "recipient-name": "",
    "recipient-phone": "",
    "blood-group": "",
    "recipient-district": "",
    "recipient-upazila": "",
    "hospital-name": "",
    "full-address": "",
    "donation-date": "",
    "donation-time": "",
    "request-message": "",
};

const INPUT_CLASS = "w-full min-h-[44px] px-3.5 py-2.5 rounded border bg-surface-container-lowest text-on-surface font-body text-body-md focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary";
const PLACEHOLDER_CLASS = "placeholder:text-outline";

function FieldLabel({ htmlFor, children }: { htmlFor: string; children: React.ReactNode }) {
    return (
        <label htmlFor={htmlFor} className="font-label text-label-lg text-on-surface">
            {children} <span className="text-error" aria-hidden="true">*</span>
        </label>
    );
}

interface CreatedDonationRequest {
    _id: string;
    recipientName: string;
    bloodGroup: string;
    status: string;
}

export function CreateDonationRequest() {
    const { data: session } = useSession();
    const [values, setValues] = useState<Record<string, string>>(EMPTY_VALUES);
    const [errors, setErrors] = useState<string[]>([]);
    const [submitting, setSubmitting] = useState(false);
    const [created, setCreated] = useState<{ recipient: string; bloodGroup: string } | null>(null);
    const bannerRef = useRef<HTMLDivElement>(null);

    const requesterName = session?.user?.name ?? "";
    const requesterEmail = session?.user?.email ?? "";

    const [districts, setDistricts] = useState<DistrictOption[]>([]);
    const [selectedDistrict, setSelectedDistrict] = useState<DistrictOption | null>(null);
    const [upazilas, setUpazilas] = useState<UpazilaOption[]>([]);
    const [loadingDistricts, setLoadingDistricts] = useState(true);
    const [loadingUpazilas, setLoadingUpazilas] = useState(false);

    const messageLength = values["request-message"].length;

    // Load the official Bangladesh district list once when the form mounts.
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

    // Fetch upazilas whenever the selected district changes; ignore stale responses.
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

    // Reference scrolls the success banner into view after submitting.
    useEffect(() => {
        if (created) bannerRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }, [created]);

    function update(id: string, value: string) {
        setValues((prev) => ({ ...prev, [id]: value }));
        setErrors((prev) => prev.filter((field) => field !== id));
    }

    function onDistrictChange(districtId: string) {
        const picked = districts.find((d) => d.id === districtId) ?? null;
        setSelectedDistrict(picked);
        setUpazilas([]);
        setLoadingUpazilas(Boolean(picked));
        setValues((prev) => ({
            ...prev,
            "recipient-district": picked?.name ?? "",
            "recipient-upazila": "",
        }));
        setErrors((prev) => prev.filter((field) => field !== "recipient-district" && field !== "recipient-upazila"));
    }

    async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (submitting) return;

        const invalid = REQUIRED_FIELDS.filter((id) => values[id].trim() === "");
        const locationError = validateLocationSelection({
            district: selectedDistrict,
            upazila: values["recipient-upazila"],
            upazilas,
        });
        if (locationError && !invalid.includes("recipient-upazila") && selectedDistrict) {
            invalid.push("recipient-upazila");
        }
        setErrors(invalid);

        if (invalid.length > 0 || !selectedDistrict) {
            setCreated(null);
            if (locationError && selectedDistrict && values["recipient-upazila"]) {
                toast.error(locationError);
            }
            document.getElementById(invalid[0] ?? "recipient-district")?.focus();
            return;
        }

        const dateValue = new Date(`${values["donation-date"]}T${values["donation-time"]}`);
        if (Number.isNaN(dateValue.getTime())) {
            setErrors(["donation-date", "donation-time"]);
            setCreated(null);
            toast.error("Please select a valid donation date and time.");
            document.getElementById("donation-date")?.focus();
            return;
        }

        const payload = {
            recipientName: values["recipient-name"].trim(),
            recipientPhone: values["recipient-phone"].trim(),
            bloodGroup: values["blood-group"],
            hospital: values["hospital-name"].trim(),
            address: values["full-address"].trim(),
            district: selectedDistrict.name,
            upazila: values["recipient-upazila"],
            donationDate: dateValue.toISOString(),
            message: values["request-message"].trim(),
        };

        setSubmitting(true);
        setCreated(null);
        try {
            const data = await apiRequest<CreatedDonationRequest>("/api/v1/requests", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            });
            setCreated({ recipient: data.recipientName, bloodGroup: data.bloodGroup });
            toast.success(`Request for ${data.recipientName} (${data.bloodGroup}) has been saved with Pending status.`);
        } catch (err) {
            let message = err instanceof Error ? err.message : "Could not create donation request.";
            if (err instanceof ApiError && Array.isArray(err.details) && err.details.length > 0) {
                const first = err.details[0] as { message?: string } | undefined;
                if (first?.message) {
                    message = first.message;
                }
            }
            toast.error(message);
        } finally {
            setSubmitting(false);
        }
    }

    function borderClass(id: string) {
        return errors.includes(id) ? "border-error" : "border-outline";
    }

    function errorText(id: string, message: string) {
        if (!errors.includes(id)) return null;
        return (
            <p className="font-body text-label-sm text-error" role="alert">
                {message}
            </p>
        );
    }

    return (
        <div className="max-w-4xl w-full mx-auto flex flex-col gap-6">
            {/* Page Heading + Back to Dashboard */}
            <section aria-label="Page heading" className="flex flex-col gap-3">
                <div>
                    <Link
                        href="/dashboard"
                        className="inline-flex items-center gap-1.5 font-label text-label-lg text-on-surface-variant hover:text-primary transition-colors duration-state-change ease-state-change"
                    >
                        <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>Back to Dashboard</span>
                    </Link>
                </div>
                <div className="flex flex-col gap-1 min-w-0">
                    <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface text-balance">Create Donation Request</h1>
                    <p className="font-body text-body-md text-on-surface-variant text-pretty">Provide recipient, hospital, and schedule details so nearby verified donors can respond quickly.</p>
                </div>
            </section>

            {/* Submission Success Banner */}
            {created && (
                <div ref={bannerRef} role="status" aria-live="polite" className="bg-success-container border border-success rounded-lg p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div className="flex items-start gap-3">
                        <div className="w-9 h-9 rounded-full bg-success-container text-on-success-container flex items-center justify-center shrink-0">
                            <Check className="w-4 h-4" aria-hidden="true" />
                        </div>
                        <div className="flex flex-col gap-0.5">
                            <p className="font-title text-title-md text-on-success-container">Donation request created</p>
                            <p className="font-body text-body-md text-on-success-container">
                                Request for {created.recipient} ({created.bloodGroup}) has been saved with Pending status.
                            </p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                        <Link
                            href="/dashboard/my-donation-requests"
                            className="min-h-[40px] px-4 py-2 rounded bg-success-container text-on-success-container font-label text-label-lg inline-flex items-center justify-center"
                        >
                            View My Requests
                        </Link>
                    </div>
                </div>
            )}

            {/* Create Request Form */}
            <form noValidate onSubmit={handleSubmit} className="bg-surface-container-lowest border border-outline-variant rounded-lg p-5 sm:p-8 flex flex-col gap-8">
                {/* Group 1: Requester Information (read-only) */}
                <section className="flex flex-col gap-4">
                    <div className="pb-2 border-b border-outline-variant flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                        <h2 className="font-title text-title-md text-on-surface">Requester Information</h2>
                        <span className="font-body text-label-sm text-on-surface-variant">Auto-filled from your account</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="flex flex-col gap-1.5">
                            <label htmlFor="requester-name" className="font-label text-label-lg text-on-surface">Requester Name</label>
                            <input
                                id="requester-name"
                                name="requesterName"
                                type="text"
                                value={requesterName}
                                placeholder="Signed-in user"
                                readOnly
                                className={`${INPUT_CLASS} bg-surface-container-low text-on-surface-variant cursor-not-allowed`}
                            />
                        </div>

                        <div className="flex flex-col gap-1.5">
                            <label htmlFor="requester-email" className="font-label text-label-lg text-on-surface">Requester Email</label>
                            <input
                                id="requester-email"
                                name="requesterEmail"
                                type="email"
                                value={requesterEmail}
                                placeholder="Signed-in user email"
                                readOnly
                                className={`${INPUT_CLASS} bg-surface-container-low text-on-surface-variant cursor-not-allowed`}
                            />
                        </div>
                    </div>
                </section>

                {/* Group 2: Recipient & Location */}
                <section className="flex flex-col gap-4">
                    <div className="pb-2 border-b border-outline-variant">
                        <h2 className="font-title text-title-md text-on-surface">Recipient &amp; Location</h2>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="flex flex-col gap-1.5">
                            <FieldLabel htmlFor="recipient-name">Recipient Name</FieldLabel>
                            <input
                                id="recipient-name"
                                name="recipientName"
                                type="text"
                                placeholder="e.g., Tariqul Hasan"
                                required
                                aria-invalid={errors.includes("recipient-name") || undefined}
                                value={values["recipient-name"]}
                                onChange={(event) => update("recipient-name", event.target.value)}
                                className={`${INPUT_CLASS} ${PLACEHOLDER_CLASS} ${borderClass("recipient-name")}`}
                            />
                            {errorText("recipient-name", "Please enter the recipient's full name.")}
                        </div>

                        <div className="flex flex-col gap-1.5">
                            <FieldLabel htmlFor="blood-group">Blood Group</FieldLabel>
                            <select
                                id="blood-group"
                                name="bloodGroup"
                                required
                                aria-invalid={errors.includes("blood-group") || undefined}
                                value={values["blood-group"]}
                                onChange={(event) => update("blood-group", event.target.value)}
                                className={`${INPUT_CLASS} ${borderClass("blood-group")}`}
                            >
                                <option value="">Select blood group</option>
                                {BLOOD_GROUPS.map((group) => (
                                    <option key={group} value={group}>{group}</option>
                                ))}
                            </select>
                            {errorText("blood-group", "Please select a required blood group.")}
                        </div>

                        <div className="flex flex-col gap-1.5">
                            <FieldLabel htmlFor="recipient-district">Recipient District</FieldLabel>
                            <select
                                id="recipient-district"
                                name="recipientDistrict"
                                required
                                disabled={loadingDistricts}
                                aria-invalid={errors.includes("recipient-district") || undefined}
                                value={selectedDistrict?.id ?? ""}
                                onChange={(event) => onDistrictChange(event.target.value)}
                                className={`${INPUT_CLASS} ${borderClass("recipient-district")} disabled:bg-surface-container-low disabled:text-on-surface-variant`}
                            >
                                <option value="">{loadingDistricts ? "Loading districts..." : "Select district"}</option>
                                {districts.map((district) => (
                                    <option key={district.id} value={district.id}>{district.name}</option>
                                ))}
                            </select>
                            {errorText("recipient-district", "Please choose the recipient's district.")}
                        </div>

                        <div className="flex flex-col gap-1.5">
                            <FieldLabel htmlFor="recipient-upazila">Recipient Upazila</FieldLabel>
                            <select
                                id="recipient-upazila"
                                name="recipientUpazila"
                                required
                                disabled={!selectedDistrict || loadingUpazilas || upazilas.length === 0}
                                aria-invalid={errors.includes("recipient-upazila") || undefined}
                                value={values["recipient-upazila"]}
                                onChange={(event) => update("recipient-upazila", event.target.value)}
                                className={`${INPUT_CLASS} ${borderClass("recipient-upazila")} disabled:bg-surface-container-low disabled:text-on-surface-variant`}
                            >
                                <option value="">
                                    {!selectedDistrict
                                        ? "Select district first"
                                        : loadingUpazilas
                                          ? "Loading upazilas..."
                                          : "Select upazila"}
                                </option>
                                {upazilas.map((upazila) => (
                                    <option key={upazila.id} value={upazila.name}>{upazila.name}</option>
                                ))}
                            </select>
                            {errorText("recipient-upazila", "Please select an upazila.")}
                        </div>

                        <div className="flex flex-col gap-1.5 sm:col-span-2">
                            <FieldLabel htmlFor="recipient-phone">Recipient Phone</FieldLabel>
                            <input
                                id="recipient-phone"
                                name="recipientPhone"
                                type="tel"
                                placeholder="e.g., 01712345678"
                                required
                                aria-invalid={errors.includes("recipient-phone") || undefined}
                                value={values["recipient-phone"]}
                                onChange={(event) => update("recipient-phone", event.target.value)}
                                className={`${INPUT_CLASS} ${PLACEHOLDER_CLASS} ${borderClass("recipient-phone")}`}
                            />
                            {errorText("recipient-phone", "Please enter the recipient's phone number.")}
                        </div>
                    </div>
                </section>

                {/* Group 3: Hospital & Schedule */}
                <section className="flex flex-col gap-4">
                    <div className="pb-2 border-b border-outline-variant">
                        <h2 className="font-title text-title-md text-on-surface">Hospital &amp; Schedule</h2>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="flex flex-col gap-1.5 sm:col-span-2">
                            <FieldLabel htmlFor="hospital-name">Hospital Name</FieldLabel>
                            <input
                                id="hospital-name"
                                name="hospitalName"
                                type="text"
                                placeholder="e.g., Dhaka Medical College Hospital"
                                required
                                aria-invalid={errors.includes("hospital-name") || undefined}
                                value={values["hospital-name"]}
                                onChange={(event) => update("hospital-name", event.target.value)}
                                className={`${INPUT_CLASS} ${PLACEHOLDER_CLASS} ${borderClass("hospital-name")}`}
                            />
                            {errorText("hospital-name", "Please enter the hospital or clinic name.")}
                        </div>

                        <div className="flex flex-col gap-1.5 sm:col-span-2">
                            <FieldLabel htmlFor="full-address">Full Address</FieldLabel>
                            <input
                                id="full-address"
                                name="fullAddress"
                                type="text"
                                placeholder="e.g., Zahir Raihan Road, Ward 14, Bed 6"
                                required
                                aria-invalid={errors.includes("full-address") || undefined}
                                value={values["full-address"]}
                                onChange={(event) => update("full-address", event.target.value)}
                                className={`${INPUT_CLASS} ${PLACEHOLDER_CLASS} ${borderClass("full-address")}`}
                            />
                            {errorText("full-address", "Please provide the full street, ward, or unit address.")}
                        </div>

                        <div className="flex flex-col gap-1.5">
                            <FieldLabel htmlFor="donation-date">Donation Date</FieldLabel>
                            <input
                                id="donation-date"
                                name="donationDate"
                                type="date"
                                required
                                aria-invalid={errors.includes("donation-date") || undefined}
                                value={values["donation-date"]}
                                onChange={(event) => update("donation-date", event.target.value)}
                                className={`${INPUT_CLASS} tabular-nums ${borderClass("donation-date")}`}
                            />
                            {errorText("donation-date", "Please select a valid donation date.")}
                        </div>

                        <div className="flex flex-col gap-1.5">
                            <FieldLabel htmlFor="donation-time">Donation Time</FieldLabel>
                            <input
                                id="donation-time"
                                name="donationTime"
                                type="time"
                                required
                                aria-invalid={errors.includes("donation-time") || undefined}
                                value={values["donation-time"]}
                                onChange={(event) => update("donation-time", event.target.value)}
                                className={`${INPUT_CLASS} tabular-nums ${borderClass("donation-time")}`}
                            />
                            {errorText("donation-time", "Please select the preferred donation time.")}
                        </div>
                    </div>
                </section>

                {/* Group 4: Request Message */}
                <section className="flex flex-col gap-4">
                    <div className="pb-2 border-b border-outline-variant">
                        <h2 className="font-title text-title-md text-on-surface">Request Message</h2>
                    </div>

                    <div className="flex flex-col gap-1.5">
                        <div className="flex items-center justify-between gap-2">
                            <FieldLabel htmlFor="request-message">Why blood is needed</FieldLabel>
                            <span className="font-mono text-label-sm text-on-surface-variant tabular-nums">{messageLength} / 400</span>
                        </div>
                        <textarea
                            id="request-message"
                            name="requestMessage"
                            rows={4}
                            maxLength={400}
                            required
                            placeholder="Share helpful context for donors (e.g., surgery schedule, units needed, or contact instructions at reception)."
                            aria-invalid={errors.includes("request-message") || undefined}
                            value={values["request-message"]}
                            onChange={(event) => update("request-message", event.target.value)}
                            className={`w-full px-3.5 py-2.5 rounded border bg-surface-container-lowest text-on-surface font-body text-body-md focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary ${PLACEHOLDER_CLASS} ${borderClass("request-message")}`}
                        />
                        {errorText("request-message", "Please write a brief message explaining the request.")}
                    </div>
                </section>

                {/* Form Actions */}
                <div className="pt-4 border-t border-outline-variant flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3">
                    <Link
                        href="/dashboard"
                        className="min-h-[44px] px-5 py-2.5 rounded border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low text-on-surface font-label text-label-lg inline-flex items-center justify-center gap-2 transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                        <span>Cancel &amp; Return</span>
                    </Link>

                    <button
                        type="submit"
                        disabled={submitting}
                        className="min-h-[44px] px-6 py-2.5 rounded bg-primary hover:bg-primary-container text-on-primary font-label text-label-lg inline-flex items-center justify-center gap-2 transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                        {submitting ? (
                            <Loader2 className="w-4 h-4 shrink-0 animate-spin" aria-hidden="true" />
                        ) : (
                            <Send className="w-4 h-4 shrink-0" aria-hidden="true" />
                        )}
                        <span>{submitting ? "Submitting..." : "Submit Donation Request"}</span>
                    </button>
                </div>
            </form>
        </div>
    );
}
