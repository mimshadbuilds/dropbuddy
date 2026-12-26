"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
    Mail,
    Lock,
    Eye,
    EyeOff,
    ArrowRight,
    HeartHandshake,
    Droplet,
    ShieldCheck,
    AlertCircle,
    CheckCircle2,
    AlertTriangle,
} from "lucide-react";
import { toast } from "sonner";
import { signIn } from "../../app/lib/auth-client";

type FieldErrors = Partial<Record<"email" | "password", string>>;

/** Default vs. invalid border/focus classes (reference swaps these per field). */
function fieldBorder(bad?: string) {
    return bad
        ? "border-error focus:border-error focus:ring-2 focus:ring-error/20"
        : "border-outline-variant focus:border-primary focus:ring-2 focus:ring-primary/20";
}

const HIGHLIGHTS = [
    {
        icon: Droplet,
        title: "Direct donor matching",
        text: "Connect with patients by blood group and district.",
    },
    {
        icon: HeartHandshake,
        title: "Hospital-backed requests",
        text: "Review hospital details and urgency before committing.",
    },
    {
        icon: ShieldCheck,
        title: "Donor dashboard",
        text: "Track donations and keep your availability updated.",
    },
];

export function LogInForm() {
    const router = useRouter();

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);

    const [errors, setErrors] = useState<FieldErrors>({});
    const [formError, setFormError] = useState<string | null>(null);
    const [success, setSuccess] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        if (!success) return;
        // The dashboard route does not exist yet — send the user home for now.
        const timer = setTimeout(() => router.push("/"), 1200);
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

    function validate(): FieldErrors {
        const next: FieldErrors = {};

        const trimmedEmail = email.trim();
        if (!trimmedEmail) next.email = "Email address is required.";
        else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail))
            next.email = "Enter a valid email address.";

        if (!password) next.password = "Password is required.";
        else if (password.length < 8) next.password = "Password must be at least 8 characters.";

        return next;
    }

    const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();

        setFormError(null);
        setSuccess(false);

        const found = validate();
        setErrors(found);
        if (Object.keys(found).length > 0) {
            const message = "Please check your email and password and try again.";
            setFormError(message);
            toast.error(message);
            return;
        }

        setSubmitting(true);
        try {
            const { error } = await signIn.email({
                email: email.trim(),
                password,
            });
            if (error) {
                const message =
                    error.message ?? "Please check your email and password and try again.";
                setFormError(message);
                toast.error(message);
                return;
            }
            setSuccess(true);
            toast.success("Signed in successfully.");
        } catch {
            const message = "Please check your email and password and try again.";
            setFormError(message);
            toast.error(message);
        } finally {
            setSubmitting(false);
        }
    };

    const inputBase =
        "min-h-[44px] w-full rounded border bg-surface-container-lowest pl-10 py-2.5 text-body-md text-on-surface placeholder:text-on-surface-variant/60 transition-colors duration-state-change ease-state-change focus:outline-none";

    return (
        <div className="w-full max-w-5xl rounded-lg overflow-hidden border border-outline-variant bg-surface-container-lowest grid grid-cols-1 lg:grid-cols-12">
            {/* Left brand & trust column (desktop left, mobile below form) */}
            <section
                aria-label="About dropbuddy donor portal"
                className="order-2 lg:order-1 lg:col-span-5 bg-primary-container text-on-primary p-7 sm:p-10 flex flex-col justify-between gap-8"
            >
                <div className="flex flex-col gap-6">
                    {/* Brand header inside crimson panel */}
                    <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded bg-surface-container-lowest p-1 flex items-center justify-center shrink-0">
                            <Image
                                src="/logo.svg"
                                alt=""
                                aria-hidden="true"
                                width={28}
                                height={28}
                                className="w-full h-full rounded-sm"
                            />
                        </div>
                        <span className="font-headline text-title-lg leading-tight tracking-tight">
                            <span className="text-on-primary">drop</span>
                            <span className="text-on-primary-container">buddy</span>
                        </span>
                    </div>

                    {/* Headline & description */}
                    <div className="flex flex-col gap-3">
                        <h2 className="font-headline text-headline-md sm:text-headline-lg-mobile text-on-primary">
                            Connecting blood donors<br />with people in need
                        </h2>
                        <p className="font-body text-body-md text-on-primary/90 text-pretty">
                            Manage your availability and respond to urgent hospital requests.
                        </p>
                    </div>
                </div>

                {/* Key platform highlights */}
                <ul className="flex flex-col gap-5 pt-6 border-t border-on-primary/20">
                    {HIGHLIGHTS.map((item) => (
                        <li key={item.title} className="flex items-start gap-3.5">
                            <span className="w-8 h-8 rounded bg-on-primary/15 text-on-primary flex items-center justify-center shrink-0 mt-0.5">
                                <item.icon className="w-4 h-4" aria-hidden="true" />
                            </span>
                            <div className="flex flex-col gap-0.5">
                                <span className="font-title text-title-md text-on-primary">
                                    {item.title}
                                </span>
                                <span className="font-body text-body-md text-on-primary/90">
                                    {item.text}
                                </span>
                            </div>
                        </li>
                    ))}
                </ul>
            </section>

            {/* Right sign-in form column (desktop right, mobile first) */}
            <section
                aria-label="Sign in form"
                className="order-1 lg:order-2 lg:col-span-7 p-6 sm:p-10 lg:p-12 flex flex-col justify-center bg-surface-container-lowest"
            >
                <div className="w-full max-w-md mx-auto flex flex-col">
                    {/* Portal header */}
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                        <span className="font-label text-label-sm uppercase tracking-wider text-primary">
                            Portal Access
                        </span>
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-label text-label-sm">
                            <Lock className="w-3 h-3" aria-hidden="true" />
                            Secure Sign In
                        </span>
                    </div>

                    <div className="flex flex-col gap-1.5 mb-7">
                        <h1 className="font-headline text-headline-lg-mobile sm:text-headline-lg text-on-surface text-balance">
                            Sign in to your account
                        </h1>
                        <p className="font-body text-body-md text-on-surface-variant text-pretty">
                            Enter your credentials to access your donor dashboard and active requests.
                        </p>
                    </div>

                    {/* Form-level error banner */}
                    {formError && (
                        <div
                            role="alert"
                            className="mb-6 rounded border border-error/30 bg-error-container px-4 py-3 text-on-error-container flex items-start gap-2.5"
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
                            className="mb-6 rounded border border-success/30 bg-success-container px-4 py-3 text-on-success-container flex items-start gap-2.5"
                        >
                            <CheckCircle2
                                className="w-4 h-4 shrink-0 mt-0.5 text-success"
                                aria-hidden="true"
                            />
                            <span className="font-body text-body-md">
                                Signed in successfully. Redirecting to your dashboard...
                            </span>
                        </div>
                    )}

                    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
                        {/* Email field */}
                        <div className="flex flex-col gap-1.5">
                            <label
                                htmlFor="signin-email"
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
                                    id="signin-email"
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

                        {/* Password field with show/hide control */}
                        <div className="flex flex-col gap-1.5">
                            <label
                                htmlFor="signin-password"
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
                                    id="signin-password"
                                    name="password"
                                    type={showPassword ? "text" : "password"}
                                    autoComplete="current-password"
                                    required
                                    placeholder="Enter your password"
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

                        {/* Primary sign-in action */}
                        <button
                            type="submit"
                            disabled={submitting}
                            className="mt-2 inline-flex items-center justify-center gap-2 w-full min-h-[44px] px-5 py-2.5 rounded bg-primary text-on-primary font-label text-label-lg transition-colors duration-state-change ease-state-change hover:bg-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            {submitting ? "Signing in…" : "Sign in"}
                            <ArrowRight className="w-4 h-4" aria-hidden="true" />
                        </button>
                    </form>

                    {/* Join as a donor link */}
                    <div className="mt-7 pt-6 border-t border-outline-variant text-center">
                        <p className="font-body text-body-md text-on-surface-variant flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1">
                            <span>New to dropbuddy?</span>
                            <Link
                                href="/register"
                                className="inline-flex items-center min-h-[44px] px-1 font-label text-label-lg text-primary hover:text-primary-container hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded"
                            >
                                Join as a donor
                            </Link>
                        </p>
                    </div>
                </div>
            </section>
        </div>
    );
}
