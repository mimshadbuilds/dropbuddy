"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { toast } from "sonner";
import { Camera, Check, Lock, MapPin, Pencil } from "lucide-react";
import { DISTRICTS, UPAZILA_MAP } from "@/lib/locations";

const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

type ProfileData = {
    name: string;
    email: string;
    bloodGroup: string;
    district: string;
    upazila: string;
    avatarDataUrl: string | null;
};

// Static clone — mirrors the Stitch reference until profile data is wired to the API.
const INITIAL_PROFILE: ProfileData = {
    name: "Nadia Rahman",
    email: "nadia@dropbuddy.org",
    bloodGroup: "O+",
    district: "Dhaka",
    upazila: "Dhanmondi",
    avatarDataUrl: null,
};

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

export function Profile() {
    const [profile, setProfile] = useState<ProfileData>(INITIAL_PROFILE); // committed values
    const [draft, setDraft] = useState<ProfileData>(INITIAL_PROFILE); // form values while editing
    const [isEditing, setIsEditing] = useState(false);
    const [showBanner, setShowBanner] = useState(false);
    const [nameError, setNameError] = useState(false);
    const nameRef = useRef<HTMLInputElement>(null);

    // The reference focuses the name field when edit mode opens.
    useEffect(() => {
        if (isEditing) nameRef.current?.focus();
    }, [isEditing]);

    const upazilaOptions = UPAZILA_MAP[draft.district] ?? [];
    const initials = getInitials(profile.name);

    function startEdit() {
        setDraft(profile);
        setShowBanner(false);
        setNameError(false);
        setIsEditing(true);
    }

    function cancelEdit() {
        setDraft(profile);
        setIsEditing(false);
    }

    function saveEdit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const name = draft.name.trim();
        if (!name) {
            setNameError(true);
            nameRef.current?.focus();
            return;
        }
        const committed = { ...draft, name };
        setProfile(committed);
        setDraft(committed);
        setIsEditing(false);
        setShowBanner(true);
        toast.success("Profile updated successfully.");
    }

    function onDistrictChange(district: string) {
        // Changing the district re-selects the new district's first upazila,
        // exactly like the reference's repopulated <select>.
        setDraft((prev) => ({ ...prev, district, upazila: UPAZILA_MAP[district]?.[0] ?? "" }));
    }

    function onAvatarChange(event: React.ChangeEvent<HTMLInputElement>) {
        const file = event.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (loadEvent) => {
            setDraft((prev) => ({ ...prev, avatarDataUrl: String(loadEvent.target?.result) }));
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
                    <div className="w-8 h-8 rounded-full bg-success text-on-success flex items-center justify-center shrink-0">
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
                            {draft.avatarDataUrl ? (
                                <Image
                                    src={draft.avatarDataUrl}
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
                            <span className="px-2.5 py-0.5 rounded-full bg-primary-tint text-primary font-label text-label-sm uppercase tracking-wide">Donor</span>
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
                            readOnly={!isEditing}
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
                            disabled={!isEditing}
                            value={draft.bloodGroup}
                            onChange={(event) => setDraft((prev) => ({ ...prev, bloodGroup: event.target.value }))}
                            className={isEditing ? EDITABLE_SELECT : READONLY_SELECT}
                        >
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
                            disabled={!isEditing}
                            value={draft.district}
                            onChange={(event) => onDistrictChange(event.target.value)}
                            className={isEditing ? EDITABLE_SELECT : READONLY_SELECT}
                        >
                            {DISTRICTS.map((district) => (
                                <option key={district} value={district}>{district}</option>
                            ))}
                        </select>
                    </div>

                    {/* Upazila */}
                    <div className="flex flex-col gap-1.5 sm:col-span-2">
                        <label htmlFor="profile-upazila" className="font-label text-label-lg text-on-surface">Upazila</label>
                        <select
                            id="profile-upazila"
                            name="upazila"
                            disabled={!isEditing}
                            value={draft.upazila}
                            onChange={(event) => setDraft((prev) => ({ ...prev, upazila: event.target.value }))}
                            className={isEditing ? EDITABLE_SELECT : READONLY_SELECT}
                        >
                            {upazilaOptions.map((upazila) => (
                                <option key={upazila} value={upazila}>{upazila}</option>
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
                            className="min-h-[44px] px-5 py-2.5 rounded border border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low text-on-surface font-label text-label-lg inline-flex items-center justify-center transition-colors duration-state-change ease-state-change focus:outline-none focus:ring-2 focus:ring-primary"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            className="min-h-[44px] px-6 py-2.5 rounded bg-primary hover:bg-primary-container text-on-primary font-label text-label-lg inline-flex items-center justify-center gap-2 transition-colors duration-state-change ease-state-change focus:outline-none focus:ring-2 focus:ring-primary"
                        >
                            <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>Save Changes</span>
                        </button>
                    </div>
                )}
            </form>
        </div>
    );
}
