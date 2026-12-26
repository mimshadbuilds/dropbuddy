"use client";

import { ChangeEvent, FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
    User,
    Upload,
    Mail,
    MapPin,
    Navigation,
    Lock,
    Eye,
    EyeOff,
    ArrowRight,
    Heart,
    AlertCircle,
    CheckCircle2,
    AlertTriangle,
} from "lucide-react";
import { toast } from "sonner";
import { signUp } from "../../app/lib/auth-client";
import {
    type DistrictOption,
    type UpazilaOption,
    validateLocationSelection,
} from "../../lib/actions/location-state";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8080";

const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

const AVATAR_HINT = "JPG, PNG or WebP (max 2MB)";

interface Envelope<T> {
    success: boolean;
    message: string;
    data: T;
}

type FieldErrors = Partial<
    Record<
        "name" | "email" | "bloodGroup" | "district" | "upazila" | "password" | "confirmPassword",
        string
    >
>;

/** Default vs. invalid border/focus classes (reference swaps these per field). */
function fieldBorder(bad?: string) {
    return bad
        ? "border-error focus:border-error focus:ring-2 focus:ring-error/20"
        : "border-outline-variant focus:border-primary focus:ring-2 focus:ring-primary/20";
}

export function RegisterForm() {
    const router = useRouter();

    const [districts, setDistricts] = useState<DistrictOption[]>([]);
    const [district, setDistrict] = useState<DistrictOption | null>(null);
    const [upazila, setUpazila] = useState("");
    const [upazilas, setUpazilas] = useState<UpazilaOption[]>([]);
    const [locationError, setLocationError] = useState<string | null>(null);

    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [bloodGroup, setBloodGroup] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirm, setShowConfirm] = useState(false);
    const [avatarPreview, setAvatarPreview] = useState("");
    const [avatarName, setAvatarName] = useState("");
    const [avatarError, setAvatarError] = useState<string | null>(null);

    const [errors, setErrors] = useState<FieldErrors>({});
    const [formError, setFormError] = useState<string | null>(null);
    const [success, setSuccess] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    // Load the district list once when the form mounts.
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

    // Fetch the upazilas of the selected district; changing the district
    // aborts the previous request so a stale response is ignored.
    useEffect(() => {
        if (!district) return;
        const controller = new AbortController();
        (async () => {
            try {
                const res = await fetch(
                    `${API_BASE}/api/v1/locations/districts/${district.id}/upazilas`,
                    { signal: controller.signal },
                );
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                const body = (await res.json()) as Envelope<UpazilaOption[]>;
                setUpazilas(body.data ?? []);
                setLocationError(null);
            } catch {
                if (!controller.signal.aborted) {
                    setLocationError("Could not load upazilas for the selected district.");
                }
            }
        })();
        return () => controller.abort();
    }, [district]);

    // Sign-up creates no session (autoSignIn: false) — after a short moment
    // on the success banner, continue to the login page.
    useEffect(() => {
        if (!success) return;
        const timer = setTimeout(() => router.push("/login"), 1200);
        return () => clearTimeout(timer);
    }, [success, router]);

    function clearError(key: keyof FieldErrors) {
        setErrors((prev) => {
            if (!(key in prev)) return prev;
            const next = { ...prev };
            delete next[key];
            return next;
        });
        setFormError(null);
    }

    // Preview only — the reference never submits the file.
    function onAvatarChange(e: ChangeEvent<HTMLInputElement>) {
        const file = e.target.files?.[0];
        setAvatarError(null);
        if (!file) return;
        if (file.size > 2 * 1024 * 1024) {
            setAvatarError("Image must be smaller than 2MB.");
            e.target.value = "";
            return;
        }
        const reader = new FileReader();
        reader.onload = (e) => {
            setAvatarPreview(String(e.target?.result ?? ""));
            setAvatarName(file.name);
        };
        reader.readAsDataURL(file);
    }

    function removeAvatar() {
        setAvatarPreview("");
        setAvatarName("");
        setAvatarError(null);
    }

    function validate(): FieldErrors {
        const next: FieldErrors = {};

        if (!name.trim()) next.name = "Full name is required.";

        const trimmedEmail = email.trim();
        if (!trimmedEmail) next.email = "Email address is required.";
        else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail))
            next.email = "Enter a valid email address.";

        if (!bloodGroup) next.bloodGroup = "Please select your blood group.";

        if (!district) {
            next.district = "Select your district.";
        } else {
            const locationMessage = validateLocationSelection({ district, upazila, upazilas });
            if (locationMessage) next.upazila = locationMessage;
        }

        if (password.length < 8) next.password = "At least 8 characters required.";

        if (!confirmPassword) next.confirmPassword = "Please confirm your password.";
        else if (confirmPassword !== password)
            next.confirmPassword = "Passwords do not match.";

        return next;
    }

    const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();

        setFormError(null);
        setSuccess(false);

        const found = validate();
        setErrors(found);
        if (Object.keys(found).length > 0) {
            const message = "Please fix the highlighted fields before submitting.";
            setFormError(message);
            toast.error(message);
            return;
        }
        if (!district) return; // unreachable — narrows the type below

        setSubmitting(true);
        try {
            const { error } = await signUp.email({
                name: name.trim(),
                email: email.trim(),
                password,
                district: district.name,
                upazila,
                bloodGroup: bloodGroup.toLowerCase(), // lowercase values (AP-18)
            });
            if (error) {
                const message = error.message ?? "Registration failed.";
                setFormError(message);
                toast.error(message);
                return;
            }
            setSuccess(true);
            toast.success("Registration complete! Your donor profile is ready.");
        } catch {
            const message = "Registration failed. Please try again.";
            setFormError(message);
            toast.error(message);
        } finally {
            setSubmitting(false);
        }
    };

    const inputBase =
        "min-h-[44px] w-full rounded border bg-surface-container-lowest pl-10 py-2.5 text-body-md text-on-surface placeholder:text-on-surface-variant/60 transition-colors duration-state-change ease-state-change focus:outline-none";

    return (
        <div className="w-full max-w-xl rounded-lg overflow-hidden border border-outline-variant bg-surface-container-lowest">
            <section
                aria-label="Donor registration form"
                className="p-6 flex flex-col justify-center bg-surface-container-lowest"
            >
                <div className="w-full max-w-lg mx-auto flex flex-col">
                    {/* Portal header */}
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                        <span className="font-label text-label-sm uppercase tracking-wider text-primary">
                            Donor Registration
                        </span>
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-label text-label-sm">
                            <Heart className="w-3 h-3" aria-hidden="true" />
                            Voluntary Network
                        </span>
                    </div>

                    <div className="flex flex-col gap-1.5 mb-3">
                        <h1 className="font-headline text-headline-lg-mobile sm:text-headline-lg text-on-surface text-balance">
                            Join as a donor
                        </h1>
                        <p className="font-body text-body-md text-on-surface-variant text-pretty">
                            Enter your details below to create your DropBuddy
                            donor account.
                        </p>
                    </div>

                    {/* Form-level error banner */}
                    {formError && (
                        <div
                            role="alert"
                            className="mb-5 rounded border border-error/30 bg-error-container px-4 py-3 text-on-error-container flex items-start gap-2.5"
                        >
                            <AlertCircle
                                className="w-4 h-4 shrink-0 mt-0.5 text-error"
                                aria-hidden="true"
                            />
                            <span className="font-body text-body-md">{formError}</span>
                        </div>
                    )}

                    {/* Form-level success banner */}
                    {success && (
                        <div
                            role="status"
                            className="mb-5 rounded border border-success/30 bg-success-container px-4 py-3 text-on-success-container flex items-start gap-2.5">
                            <CheckCircle2
                                className="w-4 h-4 shrink-0 mt-0.5 text-success"
                                aria-hidden="true"
                            />
                            <span className="font-body text-body-md">
                                Registration complete! Your donor profile is ready.
                            </span>
                        </div>
                    )}

                    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-3">
                        {/* Avatar image upload */}
                        <div className="flex flex-col gap-1.5">
                            <span className="font-label text-label-lg text-on-surface">
                                Profile photo
                            </span>
                            <div className="flex flex-wrap items-center gap-4 p-3 rounded border border-outline-variant bg-surface">
                                <div className="relative w-14 h-14 rounded-full bg-surface-container-lowest border border-outline-variant flex items-center justify-center overflow-hidden shrink-0 text-on-surface-variant">
                                    {avatarPreview ? (
                                        <Image
                                            src={avatarPreview}
                                            alt="Uploaded avatar preview"
                                            fill
                                            sizes="56px"
                                            className="object-cover"
                                        />
                                    ) : (
                                        <User className="w-6 h-6" aria-hidden="true" />
                                    )}
                                </div>
                                <div className="flex-1 min-w-[180px] flex flex-col gap-1.5">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <label className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded bg-surface-container-lowest border border-outline-variant text-on-surface font-label text-label-lg cursor-pointer transition-colors duration-state-change ease-state-change hover:bg-surface-container-low focus-within:ring-2 focus-within:ring-primary">
                                            <Upload className="w-4 h-4" aria-hidden="true" />
                                            <span>Upload photo</span>
                                            <input
                                                type="file"
                                                accept="image/png,image/jpeg,image/webp"
                                                onChange={onAvatarChange}
                                                className="sr-only"
                                            />
                                        </label>
                                        {avatarPreview && (
                                            <button
                                                type="button"
                                                onClick={removeAvatar}
                                                className="inline-flex items-center justify-center min-h-[44px] px-3 py-2 rounded text-on-surface-variant hover:text-error font-label text-label-lg transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                                            >
                                                Remove
                                            </button>
                                        )}
                                    </div>
                                    <span className="font-body text-body-md text-on-surface-variant">
                                        {avatarName || AVATAR_HINT}
                                    </span>
                                </div>
                            </div>
                            {avatarError && (
                                <span
                                    role="alert"
                                    className="font-body text-body-md text-error flex items-center gap-1.5"
                                >
                                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                    <span>{avatarError}</span>
                                </span>
                            )}
                        </div>

                        {/* Name & email */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div className="flex flex-col gap-1.5">
                                <label
                                    htmlFor="register-name"
                                    className="font-label text-label-lg text-on-surface"
                                >
                                    Full name
                                </label>
                                <div className="relative flex items-center">
                                    <span
                                        aria-hidden="true"
                                        className="absolute left-3.5 text-on-surface-variant pointer-events-none flex items-center"
                                    >
                                        <User className="w-4 h-4" />
                                    </span>
                                    <input
                                        id="register-name"
                                        name="name"
                                        type="text"
                                        autoComplete="name"
                                        required
                                        placeholder="e.g. Nadia Rahman"
                                        aria-invalid={errors.name ? true : undefined}
                                        value={name}
                                        onChange={(e) => {
                                            setName(e.target.value);
                                            clearError("name");
                                        }}
                                        className={`${inputBase} pr-3.5 ${fieldBorder(errors.name)}`}
                                    />
                                </div>
                                {errors.name && (
                                    <span
                                        role="alert"
                                        className="font-body text-body-md text-error flex items-center gap-1.5"
                                    >
                                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                        <span>{errors.name}</span>
                                    </span>
                                )}
                            </div>

                            <div className="flex flex-col gap-1.5">
                                <label
                                    htmlFor="register-email"
                                    className="font-label text-label-lg text-on-surface"
                                >
                                    Email address
                                </label>
                                <div className="relative flex items-center">
                                    <span
                                        aria-hidden="true"
                                        className="absolute left-3.5 text-on-surface-variant pointer-events-none flex items-center"
                                    >
                                        <Mail className="w-4 h-4" />
                                    </span>
                                    <input
                                        id="register-email"
                                        name="email"
                                        type="email"
                                        inputMode="email"
                                        autoComplete="email"
                                        required
                                        placeholder="you@example.com"
                                        aria-invalid={errors.email ? true : undefined}
                                        value={email}
                                        onChange={(e) => {
                                            setEmail(e.target.value);
                                            clearError("email");
                                        }}
                                        className={`${inputBase} pr-3.5 ${fieldBorder(errors.email)}`}
                                    />
                                </div>
                                {errors.email && (
                                    <span
                                        role="alert"
                                        className="font-body text-body-md text-error flex items-center gap-1.5"
                                    >
                                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                        <span>{errors.email}</span>
                                    </span>
                                )}
                            </div>
                        </div>

                        {/* Blood group selector */}
                        <div className="flex flex-col gap-1.5">
                            <span
                                id="blood-group-label"
                                className="font-label text-label-lg text-on-surface">
                                Blood group
                            </span>
                            <div
                                role="radiogroup"
                                aria-labelledby="blood-group-label"
                                className="grid grid-cols-4 sm:grid-cols-8 gap-2">
                                {BLOOD_GROUPS.map((group) => {
                                    const selected = bloodGroup === group;
                                    return (
                                        <button
                                            key={group}
                                            type="button"
                                            role="radio"
                                            aria-checked={selected}
                                            onClick={() => {
                                                setBloodGroup(group);
                                                clearError("bloodGroup");
                                            }}
                                            className={`min-h-[44px] rounded border font-mono text-mono-md transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                                                selected
                                                    ? "border-primary bg-primary-tint text-primary font-semibold"
                                                    : "border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-surface-container-low"
                                            }`}
                                        >
                                            {group}
                                        </button>
                                    );
                                })}
                            </div>
                            {errors.bloodGroup && (
                                <span
                                    role="alert"
                                    className="font-body text-body-md text-error flex items-center gap-1.5"
                                >
                                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                    <span>{errors.bloodGroup}</span>
                                </span>
                            )}
                        </div>

                        {/* District & dependent upazila */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div className="flex flex-col gap-1.5">
                                <label
                                    htmlFor="register-district"
                                    className="font-label text-label-lg text-on-surface"
                                >
                                    District
                                </label>
                                <div className="relative flex items-center">
                                    <span
                                        aria-hidden="true"
                                        className="absolute left-3.5 text-on-surface-variant pointer-events-none flex items-center"
                                    >
                                        <MapPin className="w-4 h-4" />
                                    </span>
                                    <select
                                        id="register-district"
                                        name="district"
                                        required
                                        aria-invalid={errors.district ? true : undefined}
                                        value={district?.id ?? ""}
                                        onChange={(e) => {
                                            const picked = districts.find(
                                                (d) => d.id === e.target.value,
                                            );
                                            if (picked) {
                                                setDistrict(picked);
                                                setUpazila("");
                                                setUpazilas([]);
                                            }
                                            clearError("district");
                                            clearError("upazila");
                                        }}
                                        className={`${inputBase} pr-9 ${fieldBorder(errors.district)}`}
                                    >
                                        <option value="">Select district</option>
                                        {districts.map((d) => (
                                            <option key={d.id} value={d.id}>
                                                {d.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                {errors.district && (
                                    <span
                                        role="alert"
                                        className="font-body text-body-md text-error flex items-center gap-1.5"
                                    >
                                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                        <span>{errors.district}</span>
                                    </span>
                                )}
                                {locationError && (
                                    <span
                                        role="alert"
                                        className="font-body text-body-md text-error flex items-center gap-1.5"
                                    >
                                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                        <span>{locationError}</span>
                                    </span>
                                )}
                            </div>

                            <div className="flex flex-col gap-1.5">
                                <div className="flex items-center justify-between gap-2">
                                    <label
                                        htmlFor="register-upazila"
                                        className="font-label text-label-lg text-on-surface"
                                    >
                                        Upazila
                                    </label>
                                    <span
                                        className={`font-label text-label-sm ${
                                            district
                                                ? "text-primary"
                                                : "text-on-surface-variant"
                                        }`}
                                    >
                                        {district
                                            ? `In ${district.name}`
                                            : "Select district first"}
                                    </span>
                                </div>
                                <div className="relative flex items-center">
                                    <span
                                        aria-hidden="true"
                                        className="absolute left-3.5 text-on-surface-variant pointer-events-none flex items-center"
                                    >
                                        <Navigation className="w-4 h-4" />
                                    </span>
                                    <select
                                        id="register-upazila"
                                        name="upazila"
                                        required
                                        disabled={!district || upazilas.length === 0}
                                        aria-invalid={errors.upazila ? true : undefined}
                                        value={upazila}
                                        onChange={(e) => {
                                            setUpazila(e.target.value);
                                            clearError("upazila");
                                        }}
                                        className={`${inputBase} pr-9 ${fieldBorder(errors.upazila)} ${
                                            district && upazilas.length > 0
                                                ? "bg-surface-container-lowest text-on-surface"
                                                : "bg-surface-container-low text-on-surface-variant cursor-not-allowed"
                                        }`}
                                    >
                                        <option value="">
                                            {district
                                                ? `Select upazila in ${district.name}`
                                                : "Choose a district first"}
                                        </option>
                                        {upazilas.map((u) => (
                                            <option key={u.id} value={u.name}>
                                                {u.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                {errors.upazila && (
                                    <span
                                        role="alert"
                                        className="font-body text-body-md text-error flex items-center gap-1.5"
                                    >
                                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                        <span>{errors.upazila}</span>
                                    </span>
                                )}
                            </div>
                        </div>

                        {/* Password & confirm password */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div className="flex flex-col gap-1.5">
                                <label
                                    htmlFor="register-password"
                                    className="font-label text-label-lg text-on-surface"
                                >
                                    Password
                                </label>
                                <div className="relative flex items-center">
                                    <span
                                        aria-hidden="true"
                                        className="absolute left-3.5 text-on-surface-variant pointer-events-none flex items-center"
                                    >
                                        <Lock className="w-4 h-4" />
                                    </span>
                                    <input
                                        id="register-password"
                                        name="password"
                                        type={showPassword ? "text" : "password"}
                                        autoComplete="new-password"
                                        required
                                        placeholder="Min. 8 characters"
                                        aria-invalid={errors.password ? true : undefined}
                                        value={password}
                                        onChange={(e) => {
                                            setPassword(e.target.value);
                                            clearError("password");
                                        }}
                                        className={`${inputBase} pr-12 ${fieldBorder(errors.password)}`}
                                    />
                                    <button
                                        type="button"
                                        aria-label={
                                            showPassword ? "Hide password" : "Show password"
                                        }
                                        aria-pressed={showPassword}
                                        onClick={() => setShowPassword((v) => !v)}
                                        className="absolute right-0.5 inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded text-on-surface-variant hover:text-on-surface transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                                    >
                                        {showPassword ? (
                                            <EyeOff className="w-4 h-4" aria-hidden="true" />
                                        ) : (
                                            <Eye className="w-4 h-4" aria-hidden="true" />
                                        )}
                                    </button>
                                </div>
                                {errors.password && (
                                    <span
                                        role="alert"
                                        className="font-body text-body-md text-error flex items-center gap-1.5"
                                    >
                                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                        <span>{errors.password}</span>
                                    </span>
                                )}
                            </div>

                            <div className="flex flex-col gap-1.5">
                                <label
                                    htmlFor="register-confirm-password"
                                    className="font-label text-label-lg text-on-surface"
                                >
                                    Confirm password
                                </label>
                                <div className="relative flex items-center">
                                    <span
                                        aria-hidden="true"
                                        className="absolute left-3.5 text-on-surface-variant pointer-events-none flex items-center"
                                    >
                                        <Lock className="w-4 h-4" />
                                    </span>
                                    <input
                                        id="register-confirm-password"
                                        name="confirmPassword"
                                        type={showConfirm ? "text" : "password"}
                                        autoComplete="new-password"
                                        required
                                        placeholder="Re-enter password"
                                        aria-invalid={errors.confirmPassword ? true : undefined}
                                        value={confirmPassword}
                                        onChange={(e) => {
                                            setConfirmPassword(e.target.value);
                                            clearError("confirmPassword");
                                        }}
                                        className={`${inputBase} pr-12 ${fieldBorder(errors.confirmPassword)}`}
                                    />
                                    <button
                                        type="button"
                                        aria-label={
                                            showConfirm
                                                ? "Hide confirm password"
                                                : "Show confirm password"
                                        }
                                        aria-pressed={showConfirm}
                                        onClick={() => setShowConfirm((v) => !v)}
                                        className="absolute right-0.5 inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded text-on-surface-variant hover:text-on-surface transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                                    >
                                        {showConfirm ? (
                                            <EyeOff className="w-4 h-4" aria-hidden="true" />
                                        ) : (
                                            <Eye className="w-4 h-4" aria-hidden="true" />
                                        )}
                                    </button>
                                </div>
                                {errors.confirmPassword && (
                                    <span
                                        role="alert"
                                        className="font-body text-body-md text-error flex items-center gap-1.5"
                                    >
                                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                        <span>{errors.confirmPassword}</span>
                                    </span>
                                )}
                            </div>
                        </div>

                        {/* Primary action */}
                        <button
                            type="submit"
                            disabled={submitting}
                            className="mt-2 inline-flex items-center justify-center gap-2 w-full min-h-[44px] px-5 py-2.5 rounded bg-primary text-on-primary font-label text-label-lg transition-colors duration-state-change ease-state-change hover:bg-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            {submitting ? "Creating account…" : "Join as a donor"}
                            <ArrowRight className="w-4 h-4" aria-hidden="true" />
                        </button>
                    </form>

                    {/* Existing user sign-in link */}
                    <div className="mt-3 pt-3 border-t border-outline-variant text-center">
                        <p className="font-body text-body-md text-on-surface-variant flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1">
                            <span>Already have an account?</span>
                            <Link
                                href="/login"
                                className="inline-flex items-center min-h-[44px] px-1 font-label text-label-lg text-primary hover:text-primary-container hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded">
                                Log in
                            </Link>
                        </p>
                    </div>
                </div>
            </section>
        </div>
    );
}
