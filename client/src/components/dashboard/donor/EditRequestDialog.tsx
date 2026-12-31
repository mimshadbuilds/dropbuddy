"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Loader2, Save } from "lucide-react";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { ApiError, apiRequest, publicApiRequest } from "@/lib/api";
import {
    type DistrictOption,
    type UpazilaOption,
    validateLocationSelection,
} from "@/lib/actions/location-state";

const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

const INPUT_CLASS =
    "w-full min-h-[44px] px-3.5 py-2.5 rounded border bg-surface-container-lowest text-on-surface font-body text-body-md focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary";
const PLACEHOLDER_CLASS = "placeholder:text-outline";

export type EditableDonationRequest = {
    id: string;
    recipientName: string;
    recipientPhone: string;
    bloodGroup: string;
    hospital: string;
    address: string;
    district: string;
    upazila: string;
    donationDate: string;
    message: string;
};

type FormValues = {
    recipientName: string;
    recipientPhone: string;
    bloodGroup: string;
    hospital: string;
    address: string;
    upazila: string;
    donationDate: string;
    donationTime: string;
    message: string;
};

function toLocalDateAndTime(iso: string): { date: string; time: string } {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) {
        return { date: "", time: "" };
    }
    const pad = (n: number) => String(n).padStart(2, "0");
    return {
        date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
        time: `${pad(d.getHours())}:${pad(d.getMinutes())}`,
    };
}

function FieldLabel({ htmlFor, children }: { htmlFor: string; children: React.ReactNode }) {
    return (
        <label htmlFor={htmlFor} className="font-label text-label-sm text-on-surface">
            {children} <span className="text-error" aria-hidden="true">*</span>
        </label>
    );
}

type EditRequestDialogProps = {
    request: EditableDonationRequest | null;
    onClose: () => void;
    onSaved: () => void;
};

export function EditRequestDialog({ request, onClose, onSaved }: EditRequestDialogProps) {
    return (
        <EditRequestDialogInner
            key={request?.id ?? "closed"}
            request={request}
            onClose={onClose}
            onSaved={onSaved}
        />
    );
}

function initialValues(request: EditableDonationRequest | null): FormValues {
    if (!request) {
        return {
            recipientName: "",
            recipientPhone: "",
            bloodGroup: "",
            hospital: "",
            address: "",
            upazila: "",
            donationDate: "",
            donationTime: "",
            message: "",
        };
    }
    const { date, time } = toLocalDateAndTime(request.donationDate);
    return {
        recipientName: request.recipientName,
        recipientPhone: request.recipientPhone,
        bloodGroup: request.bloodGroup,
        hospital: request.hospital,
        address: request.address,
        upazila: request.upazila,
        donationDate: date,
        donationTime: time,
        message: request.message,
    };
}

function EditRequestDialogInner({ request, onClose, onSaved }: EditRequestDialogProps) {
    const [values, setValues] = useState<FormValues>(() => initialValues(request));
    const [districts, setDistricts] = useState<DistrictOption[]>([]);
    const [selectedDistrict, setSelectedDistrict] = useState<DistrictOption | null>(null);
    const [upazilas, setUpazilas] = useState<UpazilaOption[]>([]);
    const [loadingDistricts, setLoadingDistricts] = useState(Boolean(request));
    const [loadingUpazilas, setLoadingUpazilas] = useState(false);
    const [errors, setErrors] = useState<string[]>([]);
    const [saving, setSaving] = useState(false);

    // Load districts when mounted for an open request and preselect its district.
    useEffect(() => {
        if (!request) return;
        let cancelled = false;
        publicApiRequest<DistrictOption[]>("/api/v1/locations/districts")
            .then((list) => {
                if (cancelled) return;
                setDistricts(list);
                const matched =
                    list.find((d) => d.name.toLowerCase() === request.district.toLowerCase()) ??
                    null;
                setSelectedDistrict(matched);
                if (matched) {
                    setLoadingUpazilas(true);
                }
            })
            .catch(() => {
                if (!cancelled) {
                    toast.error("Could not load districts.");
                }
            })
            .finally(() => {
                if (!cancelled) {
                    setLoadingDistricts(false);
                }
            });

        return () => {
            cancelled = true;
        };
    }, [request]);

    // Fetch upazilas for the currently selected district.
    useEffect(() => {
        if (!request || !selectedDistrict) return;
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
    }, [request, selectedDistrict]);

    function update<K extends keyof FormValues>(key: K, value: FormValues[K]) {
        setValues((prev) => ({ ...prev, [key]: value }));
        setErrors((prev) => prev.filter((item) => item !== key));
    }

    function onDistrictChange(districtId: string) {
        const picked = districts.find((d) => d.id === districtId) ?? null;
        setSelectedDistrict(picked);
        setUpazilas([]);
        setLoadingUpazilas(Boolean(picked));
        setValues((prev) => ({ ...prev, upazila: "" }));
        setErrors((prev) => prev.filter((item) => item !== "district" && item !== "upazila"));
    }

    function borderClass(key: string) {
        return errors.includes(key) ? "border-error" : "border-outline";
    }

    async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!request || saving) return;

        const invalid: string[] = [];
        if (!values.recipientName.trim()) invalid.push("recipientName");
        if (!values.recipientPhone.trim()) invalid.push("recipientPhone");
        if (!values.bloodGroup) invalid.push("bloodGroup");
        if (!selectedDistrict) invalid.push("district");
        if (!values.upazila) invalid.push("upazila");
        if (!values.hospital.trim()) invalid.push("hospital");
        if (!values.address.trim()) invalid.push("address");
        if (!values.donationDate) invalid.push("donationDate");
        if (!values.donationTime) invalid.push("donationTime");
        if (!values.message.trim()) invalid.push("message");

        const locationError = validateLocationSelection({
            district: selectedDistrict,
            upazila: values.upazila,
            upazilas,
        });
        if (locationError && selectedDistrict && !invalid.includes("upazila")) {
            invalid.push("upazila");
        }

        setErrors(invalid);
        if (invalid.length > 0 || !selectedDistrict) {
            if (locationError && selectedDistrict && values.upazila) {
                toast.error(locationError);
            } else {
                toast.error("Please fill in all required fields.");
            }
            return;
        }

        const dateObj = new Date(`${values.donationDate}T${values.donationTime}`);
        if (Number.isNaN(dateObj.getTime())) {
            setErrors(["donationDate", "donationTime"]);
            toast.error("Please enter a valid donation date and time.");
            return;
        }

        const payload = {
            recipientName: values.recipientName.trim(),
            recipientPhone: values.recipientPhone.trim(),
            bloodGroup: values.bloodGroup,
            hospital: values.hospital.trim(),
            address: values.address.trim(),
            district: selectedDistrict.name,
            upazila: values.upazila,
            donationDate: dateObj.toISOString(),
            message: values.message.trim(),
        };

        setSaving(true);
        try {
            await apiRequest(`/api/v1/requests/${encodeURIComponent(request.id)}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            });
            toast.success("Donation request updated");
            onClose();
            onSaved();
        } catch (err) {
            let message = err instanceof Error ? err.message : "Could not update donation request.";
            if (err instanceof ApiError && Array.isArray(err.details) && err.details.length > 0) {
                const first = err.details[0] as { message?: string } | undefined;
                if (first?.message) {
                    message = first.message;
                }
            }
            toast.error(message);
        } finally {
            setSaving(false);
        }
    }

    return (
        <Dialog
            open={Boolean(request)}
            onOpenChange={(open) => {
                if (!open && !saving) onClose();
            }}
        >
            <DialogContent
                showCloseButton={!saving}
                className="sm:max-w-2xl max-h-[90vh] overflow-y-auto p-6 bg-surface-container-lowest border border-outline-variant rounded-lg"
            >
                <DialogHeader>
                    <DialogTitle className="font-title text-title-lg text-on-surface">
                        Edit Donation Request
                    </DialogTitle>
                    <DialogDescription className="font-body text-body-md text-on-surface-variant">
                        Update the recipient, hospital, schedule, and message details below.
                    </DialogDescription>
                </DialogHeader>

                <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-4 mt-2">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="flex flex-col gap-1.5">
                            <FieldLabel htmlFor="edit-recipient-name">Recipient Name</FieldLabel>
                            <input
                                id="edit-recipient-name"
                                type="text"
                                required
                                disabled={saving}
                                value={values.recipientName}
                                onChange={(e) => update("recipientName", e.target.value)}
                                className={`${INPUT_CLASS} ${PLACEHOLDER_CLASS} ${borderClass("recipientName")}`}
                            />
                        </div>

                        <div className="flex flex-col gap-1.5">
                            <FieldLabel htmlFor="edit-blood-group">Blood Group</FieldLabel>
                            <select
                                id="edit-blood-group"
                                required
                                disabled={saving}
                                value={values.bloodGroup}
                                onChange={(e) => update("bloodGroup", e.target.value)}
                                className={`${INPUT_CLASS} ${borderClass("bloodGroup")}`}
                            >
                                <option value="">Select blood group</option>
                                {BLOOD_GROUPS.map((group) => (
                                    <option key={group} value={group}>{group}</option>
                                ))}
                            </select>
                        </div>

                        <div className="flex flex-col gap-1.5 sm:col-span-2">
                            <FieldLabel htmlFor="edit-recipient-phone">Recipient Phone</FieldLabel>
                            <input
                                id="edit-recipient-phone"
                                type="tel"
                                required
                                disabled={saving}
                                value={values.recipientPhone}
                                onChange={(e) => update("recipientPhone", e.target.value)}
                                className={`${INPUT_CLASS} ${PLACEHOLDER_CLASS} ${borderClass("recipientPhone")}`}
                            />
                        </div>

                        <div className="flex flex-col gap-1.5">
                            <FieldLabel htmlFor="edit-district">District</FieldLabel>
                            <select
                                id="edit-district"
                                required
                                disabled={saving || loadingDistricts}
                                value={selectedDistrict?.id ?? ""}
                                onChange={(e) => onDistrictChange(e.target.value)}
                                className={`${INPUT_CLASS} ${borderClass("district")} disabled:bg-surface-container-low disabled:text-on-surface-variant`}
                            >
                                <option value="">{loadingDistricts ? "Loading districts..." : "Select district"}</option>
                                {districts.map((district) => (
                                    <option key={district.id} value={district.id}>{district.name}</option>
                                ))}
                            </select>
                        </div>

                        <div className="flex flex-col gap-1.5">
                            <FieldLabel htmlFor="edit-upazila">Upazila</FieldLabel>
                            <select
                                id="edit-upazila"
                                required
                                disabled={saving || !selectedDistrict || loadingUpazilas || upazilas.length === 0}
                                value={values.upazila}
                                onChange={(e) => update("upazila", e.target.value)}
                                className={`${INPUT_CLASS} ${borderClass("upazila")} disabled:bg-surface-container-low disabled:text-on-surface-variant`}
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
                        </div>

                        <div className="flex flex-col gap-1.5 sm:col-span-2">
                            <FieldLabel htmlFor="edit-hospital">Hospital Name</FieldLabel>
                            <input
                                id="edit-hospital"
                                type="text"
                                required
                                disabled={saving}
                                value={values.hospital}
                                onChange={(e) => update("hospital", e.target.value)}
                                className={`${INPUT_CLASS} ${PLACEHOLDER_CLASS} ${borderClass("hospital")}`}
                            />
                        </div>

                        <div className="flex flex-col gap-1.5 sm:col-span-2">
                            <FieldLabel htmlFor="edit-address">Full Address</FieldLabel>
                            <input
                                id="edit-address"
                                type="text"
                                required
                                disabled={saving}
                                value={values.address}
                                onChange={(e) => update("address", e.target.value)}
                                className={`${INPUT_CLASS} ${PLACEHOLDER_CLASS} ${borderClass("address")}`}
                            />
                        </div>

                        <div className="flex flex-col gap-1.5">
                            <FieldLabel htmlFor="edit-date">Donation Date</FieldLabel>
                            <input
                                id="edit-date"
                                type="date"
                                required
                                disabled={saving}
                                value={values.donationDate}
                                onChange={(e) => update("donationDate", e.target.value)}
                                className={`${INPUT_CLASS} tabular-nums ${borderClass("donationDate")}`}
                            />
                        </div>

                        <div className="flex flex-col gap-1.5">
                            <FieldLabel htmlFor="edit-time">Donation Time</FieldLabel>
                            <input
                                id="edit-time"
                                type="time"
                                required
                                disabled={saving}
                                value={values.donationTime}
                                onChange={(e) => update("donationTime", e.target.value)}
                                className={`${INPUT_CLASS} tabular-nums ${borderClass("donationTime")}`}
                            />
                        </div>

                        <div className="flex flex-col gap-1.5 sm:col-span-2">
                            <div className="flex items-center justify-between gap-2">
                                <FieldLabel htmlFor="edit-message">Request Message</FieldLabel>
                                <span className="font-mono text-label-sm text-on-surface-variant tabular-nums">
                                    {values.message.length} / 400
                                </span>
                            </div>
                            <textarea
                                id="edit-message"
                                rows={3}
                                maxLength={400}
                                required
                                disabled={saving}
                                value={values.message}
                                onChange={(e) => update("message", e.target.value)}
                                className={`w-full px-3.5 py-2.5 rounded border bg-surface-container-lowest text-on-surface font-body text-body-md focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary ${PLACEHOLDER_CLASS} ${borderClass("message")}`}
                            />
                        </div>
                    </div>

                    <div className="pt-3 border-t border-outline-variant flex items-center justify-end gap-3">
                        <button
                            type="button"
                            disabled={saving}
                            onClick={onClose}
                            className="min-h-[40px] px-4 py-2 rounded border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low text-on-surface font-label text-label-lg transition-colors duration-state-change ease-state-change disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={saving}
                            className="min-h-[40px] px-5 py-2 rounded bg-primary hover:bg-primary-container text-on-primary font-label text-label-lg inline-flex items-center gap-2 transition-colors duration-state-change ease-state-change disabled:opacity-60"
                        >
                            {saving ? (
                                <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                            ) : (
                                <Save className="w-4 h-4 shrink-0" aria-hidden="true" />
                            )}
                            <span>{saving ? "Saving..." : "Save Changes"}</span>
                        </button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}
