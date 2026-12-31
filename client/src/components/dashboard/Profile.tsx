"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { AlertCircle, Camera, Check, Loader2, Lock, MapPin, Pencil, RefreshCw } from "lucide-react";
import { apiRequest, publicApiRequest, ApiError } from "@/lib/api";
import type { DistrictOption, UpazilaOption } from "@/lib/actions/location-state";

const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

type ProfileData = {
    name: string;
    email: string;
    role: string;
    bloodGroup: string;
    district: string;
    upazila: string;
    avatarImage: string | null;
};

// Shape returned by GET/PATCH /api/v1/auth/me (server PublicUser).
type PublicUser = {
    name: string;
    email: string;
    role: string;
    bloodGroup: string | null;
    district: string | null;
    upazila: string | null;
    image: string | null;
};

const emptyProfile: ProfileData = {
    name: "",
    email: "",
    role: "",
    bloodGroup: "",
    district: "",
    upazila: "",
    avatarImage: null,
};

// ImgBB direct upload (docs/external-services.md §2, AP-16). The API key
// is public by design; the backend only ever sees the returned URL.
const IMGBB_UPLOAD_URL = "https://api.imgbb.com/1/upload";
const MAX_AVATAR_FILE_SIZE = 5 * 1024 * 1024; // 5 MB

type ImgBBUploadResponse = {
    data?: {
        display_url?: string;
        url?: string;
    };
};

async function uploadAvatarToImgBB(file: File): Promise<string> {
    const apiKey = process.env.NEXT_PUBLIC_IMAGEBB_API_KEY;
    if (!apiKey) {
        throw new Error("Image upload is not configured (missing NEXT_PUBLIC_IMAGEBB_API_KEY).");
    }
    const form = new FormData();
    form.append("key", apiKey);
    form.append("image", file);
    const response = await fetch(IMGBB_UPLOAD_URL, { method: "POST", body: form });
    if (!response.ok) {
        throw new Error(`ImgBB upload failed (status ${response.status}).`);
    }
    const body = (await response.json().catch(() => null)) as ImgBBUploadResponse | null;
    const imageUrl = body?.data?.display_url || body?.data?.url;
    if (!imageUrl) {
        throw new Error("ImgBB upload did not return an image URL.");
    }
    return imageUrl;
}

const READONLY_INPUT = "w-full min-h-[44px] px-3.5 py-2.5 rounded border border-outline-variant bg-surface-container-low text-on-surface font-body text-body-md focus:outline-none focus-visible:ring-2 focus-visible:ring-primary";
const EDITABLE_INPUT = "w-full min-h-[44px] px-3.5 py-2.5 rounded border border-outline bg-surface-container-lowest text-on-surface font-body text-body-md focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary";
const EMAIL_INPUT = "w-full min-h-[44px] px-3.5 py-2.5 rounded border border-outline-variant bg-surface-container-low text-on-surface-variant font-body text-body-md cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-primary";
const READONLY_SELECT = "w-full min-h-[44px] px-3.5 py-2.5 rounded border border-outline-variant bg-surface-container-low text-on-surface font-body text-body-md disabled:opacity-100 disabled:text-on-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-primary";
const EDITABLE_SELECT = "w-full min-h-[44px] px-3.5 py-2.5 rounded border border-outline bg-surface-container-lowest text-on-surface font-body text-body-md focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary";

function getInitials(name: string) {
    const parts = name.trim().split(/\s+/);
    if (!parts[0]) return "U";
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function roleLabel(role: string) {
    return role.charAt(0).toUpperCase() + role.slice(1);
}

export function Profile() {
    const router = useRouter();
    const [profile, setProfile] = useState<ProfileData | null>(null); // committed values
    const [draft, setDraft] = useState<ProfileData>(emptyProfile); // form values while editing
    const [isEditing, setIsEditing] = useState(false);
    const [showBanner, setShowBanner] = useState(false);
    const [nameError, setNameError] = useState(false);
    const [saving, setSaving] = useState(false);
    const [profileLoading, setProfileLoading] = useState(true);
    const [profileError, setProfileError] = useState(false);
    const [refreshKey, setRefreshKey] = useState(0);
    const [avatarFile, setAvatarFile] = useState<File | null>(null);
    const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
    const nameRef = useRef<HTMLInputElement>(null);

    const [districts, setDistricts] = useState<DistrictOption[]>([]);
    const [upazilas, setUpazilas] = useState<UpazilaOption[]>([]);
    const [locationError, setLocationError] = useState<string | null>(null);

    // The reference focuses the name field when edit mode opens.
    useEffect(() => {
        if (isEditing) nameRef.current?.focus();
    }, [isEditing]);

    // Seed the form from the real profile (GET /api/v1/auth/me, Bearer JWT).
    useEffect(() => {
        let cancelled = false;
        apiRequest<PublicUser>("/api/v1/auth/me")
            .then((user) => {
                if (cancelled) return;
                const seeded: ProfileData = {
                    name: user.name,
                    email: user.email,
                    role: user.role,
                    bloodGroup: user.bloodGroup?.toUpperCase() ?? "",
                    district: user.district ?? "",
                    upazila: user.upazila ?? "",
                    avatarImage: user.image ?? null,
                };
                setProfile(seeded);
                setDraft(seeded);
            })
            .catch(() => {
                if (!cancelled) setProfileError(true);
            })
            .finally(() => {
                if (!cancelled) setProfileLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, [refreshKey]);

    // District options come from the API (same source as the register form).
    useEffect(() => {
        let cancelled = false;
        publicApiRequest<DistrictOption[]>("/api/v1/locations/districts")
            .then((list) => {
                if (!cancelled) setDistricts(list);
            })
            .catch(() => {
                if (!cancelled) setLocationError("Could not load districts — is the API running?");
            });
        return () => {
            cancelled = true;
        };
    }, []);

    // Upazila options follow the selected district; abort stale responses.
    useEffect(() => {
        const picked = districts.find((d) => d.name === draft.district);
        if (!picked) return;
        const controller = new AbortController();
        publicApiRequest<UpazilaOption[]>(
            `/api/v1/locations/districts/${picked.id}/upazilas`,
            { signal: controller.signal },
        )
            .then((list) => {
                setUpazilas(list);
                setLocationError(null);
                // Repopulated select picks the first upazila while none is chosen.
                setDraft((prev) => (prev.upazila ? prev : { ...prev, upazila: list[0]?.name ?? "" }));
            })
            .catch(() => {
                if (!controller.signal.aborted) {
                    setLocationError("Could not load upazilas for the selected district.");
                }
            });
        return () => controller.abort();
    }, [districts, draft.district]);

    if (profileLoading) {
        return (
            <div className="max-w-4xl w-full mx-auto">
                <div role="status" aria-live="polite" className="bg-surface-container-lowest border border-outline-variant rounded-lg p-10 flex flex-col items-center justify-center text-center gap-3">
                    <Loader2 className="w-5 h-5 animate-spin text-primary" aria-hidden="true" />
                    <p className="font-body text-body-md text-on-surface-variant">Loading profile...</p>
                </div>
            </div>
        );
    }

    if (profileError || !profile) {
        return (
            <div className="max-w-4xl w-full mx-auto">
                <div role="alert" className="bg-surface-container-lowest border border-outline-variant rounded-lg p-8 flex flex-col items-center justify-center text-center gap-3">
                    <div className="w-11 h-11 rounded-full bg-error-container text-on-error-container flex items-center justify-center">
                        <AlertCircle className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div className="flex flex-col gap-1">
                        <h2 className="font-title text-title-md text-on-surface">Could not load profile</h2>
                        <p className="font-body text-body-md text-on-surface-variant max-w-sm text-pretty">Your profile could not be loaded.</p>
                    </div>
                    <button
                        type="button"
                        onClick={retryLoadProfile}
                        className="min-h-[40px] px-4 py-2 rounded border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low text-on-surface font-label text-label-lg inline-flex items-center gap-2 transition-colors duration-state-change ease-state-change"
                    >
                        <RefreshCw className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>Retry</span>
                    </button>
                </div>
            </div>
        );
    }

    const upazilaOptions = upazilas;
    const initials = getInitials(profile.name);
    const avatarSrc = avatarPreview ?? profile.avatarImage;

    function startEdit() {
        if (!profile) return;
        setDraft(profile);
        setAvatarFile(null);
        setAvatarPreview(null);
        setShowBanner(false);
        setNameError(false);
        setIsEditing(true);
    }

    function cancelEdit() {
        if (!profile) return;
        setDraft(profile);
        setAvatarFile(null);
        setAvatarPreview(null);
        setIsEditing(false);
    }

    function retryLoadProfile() {
        setProfileLoading(true);
        setProfileError(false);
        setRefreshKey((key) => key + 1);
    }

    async function saveEdit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!profile || saving) return;
        const name = draft.name.trim();
        if (!name) {
            setNameError(true);
            nameRef.current?.focus();
            toast.error("Please enter your full name.");
            return;
        }

        // Only the changed fields are sent — a name-only save never re-validates
        // stored location data the API might reject.
        const body: Record<string, unknown> = {};
        if (name !== profile.name) body.name = name;
        if (draft.bloodGroup.toLowerCase() !== profile.bloodGroup.toLowerCase()) {
            body.bloodGroup = draft.bloodGroup.toLowerCase(); // lowercase values (AP-18)
        }
        if (
            (draft.district !== profile.district || draft.upazila !== profile.upazila) &&
            draft.district &&
            draft.upazila
        ) {
            body.district = draft.district;
            body.upazila = draft.upazila;
        }

        setSaving(true);
        try {
            if (avatarFile) {
                // Complete the approved ImgBB flow: upload the selected file,
                // then send only the returned URL to the backend.
                const imageUrl = await uploadAvatarToImgBB(avatarFile);
                body.imageUrl = imageUrl;
            }
            const user = await apiRequest<PublicUser>("/api/v1/auth/me", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(body),
            });
            const committed: ProfileData = {
                ...draft,
                name: user.name,
                email: user.email,
                role: user.role,
                bloodGroup: user.bloodGroup?.toUpperCase() ?? "",
                district: user.district ?? "",
                upazila: user.upazila ?? "",
                avatarImage: user.image ?? null,
            };
            setProfile(committed);
            setDraft(committed);
            setAvatarFile(null);
            setAvatarPreview(null);
            setIsEditing(false);
            setShowBanner(true);
            toast.success("Profile updated successfully.");
            router.refresh();
        } catch (error) {
            // Surface the first validation detail when the backend sends one.
            const detail =
                error instanceof ApiError && Array.isArray(error.details)
                    ? (error.details as { message?: string }[])[0]?.message
                    : undefined;
            toast.error(detail || (error instanceof Error ? error.message : "Could not update profile."));
        } finally {
            setSaving(false);
        }
    }

    function onDistrictChange(district: string) {
        // Changing the district re-selects the new district's first upazila
        // once its options arrive (the reference's repopulated <select>).
        setDraft((prev) => ({ ...prev, district, upazila: "" }));
    }

    function onAvatarChange(event: React.ChangeEvent<HTMLInputElement>) {
        const file = event.target.files?.[0];
        if (!file) return;
        if (!file.type.startsWith("image/")) {
            toast.error("Please choose an image file.");
            return;
        }
        if (file.size > MAX_AVATAR_FILE_SIZE) {
            toast.error("Image must be 5 MB or smaller.");
            return;
        }
        setAvatarFile(file);
        const reader = new FileReader();
        reader.onload = (loadEvent) => {
            setAvatarPreview(String(loadEvent.target?.result));
        };
        reader.readAsDataURL(file);
    }

    return (
        <div className="max-w-4xl w-full mx-auto flex flex-col gap-6">
            {/* Page Heading + Edit Action */}
            <section aria-label="Profile header" className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex flex-col gap-1 min-w-0">
                    <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-on-surface text-balance">My Profile</h1>
                    <p className="font-body text-body-md text-on-surface-variant text-pretty">Shared account profile across Donor, Volunteer, and Admin workspaces.</p>
                </div>

                {!isEditing && (
                    <button
                        type="button"
                        onClick={startEdit}
                        className="min-h-[44px] px-5 py-2.5 rounded bg-primary hover:bg-primary-container text-on-primary font-label text-label-lg inline-flex items-center justify-center gap-2 transition-colors duration-state-change ease-state-change focus:outline-none focus:ring-2 focus:ring-primary"
                    >
                        <Pencil className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>Edit Profile</span>
                    </button>
                )}
            </section>

            {/* Save Success Feedback */}
            {showBanner && (
                <div role="status" aria-live="polite" className="bg-success-container border border-success rounded-lg px-5 py-4 flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-success-container text-on-success-container flex items-center justify-center shrink-0">
                        <Check className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <p className="font-body text-body-md text-on-success-container">Profile updated successfully. Fields have returned to read-only mode.</p>
                </div>
            )}

            {/* Profile Identity Card */}
            <section aria-label="Profile summary" className="bg-surface-container-lowest border border-outline-variant rounded-lg p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex items-center gap-4 min-w-0">
                    <div className="relative shrink-0">
                        <div className="w-16 h-16 rounded-full bg-primary-container text-on-primary flex items-center justify-center font-title text-title-lg overflow-hidden border border-outline-variant">
                            {avatarSrc ? (
                                <Image
                                    src={avatarSrc}
                                    alt="User avatar"
                                    width={64}
                                    height={64}
                                    unoptimized
                                    className="w-full h-full object-cover"
                                />
                            ) : (
                                <span>{initials}</span>
                            )}
                        </div>
                        <span className="absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full bg-success border-2 border-surface-container-lowest" title="Active account" />
                    </div>

                    <div className="min-w-0 flex flex-col gap-1">
                        <div className="flex flex-wrap items-center gap-2">
                            <h2 className="font-title text-title-lg text-on-surface truncate">{profile.name}</h2>
                            <span className="px-2.5 py-0.5 rounded-full bg-primary-tint text-primary font-label text-label-sm uppercase tracking-wide">{roleLabel(profile.role)}</span>
                            <span className="px-2.5 py-0.5 rounded-full bg-surface-container-low border border-outline-variant text-on-surface font-mono text-mono-md">{profile.bloodGroup}</span>
                        </div>
                        <p className="font-body text-body-md text-on-surface-variant truncate">{profile.email}</p>
                        <p className="font-body text-label-sm text-on-surface-variant flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>{profile.district}, {profile.upazila}</span>
                        </p>
                    </div>
                </div>

                {/* Avatar Upload Control (edit mode only) */}
                {isEditing && (
                    <div className="flex items-center gap-2 shrink-0">
                        <label
                            htmlFor="avatar-file-input"
                            className="min-h-[40px] px-4 py-2 rounded border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low text-on-surface font-label text-label-sm inline-flex items-center gap-2 cursor-pointer transition-colors duration-state-change ease-state-change"
                        >
                            <Camera className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>Change Avatar</span>
                        </label>
                        <input id="avatar-file-input" type="file" accept="image/*" onChange={onAvatarChange} className="sr-only" />
                    </div>
                )}
            </section>

            {/* Profile Details Form (read-only by default) */}
            <form noValidate onSubmit={saveEdit} className="bg-surface-container-lowest border border-outline-variant rounded-lg p-5 sm:p-8 flex flex-col gap-6">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-outline-variant">
                    <h2 className="font-title text-title-md text-on-surface">Personal &amp; Location Details</h2>
                    <span
                        className={`px-2.5 py-0.5 rounded-full font-label text-label-sm self-start sm:self-auto ${
                            isEditing ? "bg-primary-tint text-primary" : "bg-surface-container-low text-on-surface-variant"
                        }`}
                    >
                        {isEditing ? "Editing mode" : "Read-only mode"}
                    </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    {/* Full Name */}
                    <div className="flex flex-col gap-1.5">
                        <label htmlFor="profile-name" className="font-label text-label-lg text-on-surface">Full Name</label>
                        <input
                            id="profile-name"
                            name="name"
                            type="text"
                            ref={nameRef}
                            value={draft.name}
                            readOnly={!isEditing || saving}
                            aria-invalid={nameError || undefined}
                            aria-describedby={nameError ? "profile-name-error" : undefined}
                            onChange={(event) => {
                                const value = event.target.value;
                                setDraft((prev) => ({ ...prev, name: value }));
                                if (value.trim() !== "") setNameError(false);
                            }}
                            className={isEditing ? EDITABLE_INPUT : READONLY_INPUT}
                        />
                        {nameError && (
                            <p id="profile-name-error" className="font-body text-label-sm text-error" role="alert">
                                Please enter your full name.
                            </p>
                        )}
                    </div>

                    {/* Email (always read-only) */}
                    <div className="flex flex-col gap-1.5">
                        <div className="flex items-center justify-between gap-2">
                            <label htmlFor="profile-email" className="font-label text-label-lg text-on-surface">Email Address</label>
                            <span className="inline-flex items-center gap-1 font-label text-label-sm text-on-surface-variant">
                                <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
                                <span>Locked</span>
                            </span>
                        </div>
                        <input
                            id="profile-email"
                            name="email"
                            type="email"
                            value={profile.email}
                            readOnly
                            aria-describedby="profile-email-note"
                            className={EMAIL_INPUT}
                        />
                        <p id="profile-email-note" className="font-body text-label-sm text-on-surface-variant">Email cannot be changed after registration.</p>
                    </div>

                    {/* Blood Group */}
                    <div className="flex flex-col gap-1.5">
                        <label htmlFor="profile-blood-group" className="font-label text-label-lg text-on-surface">Blood Group</label>
                        <select
                            id="profile-blood-group"
                            name="bloodGroup"
                            disabled={!isEditing || saving}
                            value={draft.bloodGroup}
                            onChange={(event) => setDraft((prev) => ({ ...prev, bloodGroup: event.target.value }))}
                            className={isEditing ? EDITABLE_SELECT : READONLY_SELECT}
                        >
                            <option value="">Select blood group</option>
                            {BLOOD_GROUPS.map((group) => (
                                <option key={group} value={group}>{group}</option>
                            ))}
                        </select>
                    </div>

                    {/* District */}
                    <div className="flex flex-col gap-1.5">
                        <label htmlFor="profile-district" className="font-label text-label-lg text-on-surface">District</label>
                        <select
                            id="profile-district"
                            name="district"
                            disabled={!isEditing || saving}
                            value={draft.district}
                            onChange={(event) => onDistrictChange(event.target.value)}
                            className={isEditing ? EDITABLE_SELECT : READONLY_SELECT}
                        >
                            {districts.map((district) => (
                                <option key={district.id} value={district.name}>{district.name}</option>
                            ))}
                        </select>
                        {locationError && (
                            <p role="alert" className="font-body text-label-sm text-error">
                                {locationError}
                            </p>
                        )}
                    </div>

                    {/* Upazila */}
                    <div className="flex flex-col gap-1.5 sm:col-span-2">
                        <label htmlFor="profile-upazila" className="font-label text-label-lg text-on-surface">Upazila</label>
                        <select
                            id="profile-upazila"
                            name="upazila"
                            disabled={!isEditing || saving || upazilaOptions.length === 0}
                            value={draft.upazila}
                            onChange={(event) => setDraft((prev) => ({ ...prev, upazila: event.target.value }))}
                            className={isEditing ? EDITABLE_SELECT : READONLY_SELECT}
                        >
                            {upazilaOptions.map((upazila) => (
                                <option key={upazila.id} value={upazila.name}>{upazila.name}</option>
                            ))}
                        </select>
                    </div>
                </div>

                {/* Edit Mode Actions (edit mode only) */}
                {isEditing && (
                    <div className="pt-4 border-t border-outline-variant flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-3">
                        <button
                            type="button"
                            onClick={cancelEdit}
                            disabled={saving}
                            className="min-h-[44px] px-5 py-2.5 rounded border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low text-on-surface font-label text-label-lg inline-flex items-center justify-center transition-colors duration-state-change ease-state-change focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-60 disabled:cursor-not-allowed"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={saving}
                            className="min-h-[44px] px-6 py-2.5 rounded bg-primary hover:bg-primary-container text-on-primary font-label text-label-lg inline-flex items-center justify-center gap-2 transition-colors duration-state-change ease-state-change focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-60 disabled:cursor-not-allowed"
                        >
                            <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>{saving ? "Saving…" : "Save Changes"}</span>
                        </button>
                    </div>
                )}
            </form>
        </div>
    );
}
