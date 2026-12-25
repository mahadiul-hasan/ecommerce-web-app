"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { ServiceUnavailable, SignInRequired } from "@/components/service-unavailable";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { fetchMe, updateProfile } from "@/lib/api";
import { errorMessage, isAuthError, updateStoredUser } from "@/lib/graphql";
import { useAuth } from "@/lib/use-auth";

// Edit profile on its own page (UI rule), via updateProfile(displayName,
// phone). Email/password change is not in the gateway schema yet.
export default function EditProfilePage() {
  const router = useRouter();
  const { ready, isSignedIn } = useAuth();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [displayName, setDisplayName] = useState("");
  const [phone, setPhone] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!ready) return;
    if (!isSignedIn) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const me = await fetchMe();
        if (cancelled) return;
        setDisplayName(me?.displayName ?? "");
        setPhone(me?.phone ?? "");
      } catch (error) {
        if (!cancelled) setLoadError(error);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [ready, isSignedIn]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    const nextErrors: Record<string, string> = {};
    if (!displayName.trim()) nextErrors.displayName = "Full name is required.";
    if (phone.trim() && !/^01[3-9]\d{8}$/.test(phone.replace(/[\s-]/g, ""))) {
      nextErrors.phone = "Enter a valid mobile number (e.g. 01700000000).";
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSaving(true);
    setFormError(null);
    try {
      const updated = await updateProfile({
        displayName: displayName.trim(),
        phone: phone.trim() || undefined,
      });
      updateStoredUser({
        id: updated.id,
        displayName: updated.displayName,
        role: updated.role,
        avatarUrl: updated.avatarUrl,
      });
      router.push("/account");
      router.refresh();
    } catch (error) {
      setFormError(errorMessage(error));
      setSaving(false);
    }
  }

  if (!ready || loading) {
    return (
      <div className="mx-auto max-w-2xl space-y-6 px-4 py-6" aria-busy="true" aria-label="Loading profile">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!isSignedIn) {
    return (
      <div className="mx-auto max-w-2xl space-y-6 px-4 py-6">
        <h1 className="text-2xl font-bold">Edit Profile</h1>
        <SignInRequired next="/account/edit" message="Sign in to edit your profile." />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="mx-auto max-w-2xl space-y-6 px-4 py-6">
        <h1 className="text-2xl font-bold">Edit Profile</h1>
        {isAuthError(loadError) ? (
          <SignInRequired next="/account/edit" message="Your session has expired. Please sign in again." />
        ) : (
          <ServiceUnavailable error={loadError} onRetry={() => window.location.reload()} />
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6 px-4 py-6">
      <div>
        <Button asChild variant="ghost" size="sm" className="-ml-3">
          <Link href="/account">
            <ArrowLeft aria-hidden /> Back to account
          </Link>
        </Button>
        <h1 className="mt-1 text-2xl font-bold">Edit Profile</h1>
      </div>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="space-y-5 rounded-lg border bg-card p-4 shadow-sm sm:p-6"
      >
        <div className="space-y-2">
          <Label htmlFor="displayName">Full name</Label>
          <Input
            id="displayName"
            autoComplete="name"
            value={displayName}
            disabled={saving}
            aria-invalid={Boolean(errors.displayName)}
            onChange={(event) => setDisplayName(event.target.value)}
          />
          {errors.displayName ? (
            <p role="alert" className="text-xs text-destructive">{errors.displayName}</p>
          ) : null}
        </div>
        <div className="space-y-2">
          <Label htmlFor="phone">Mobile number (optional)</Label>
          <Input
            id="phone"
            type="tel"
            autoComplete="tel"
            inputMode="tel"
            placeholder="01700000000"
            value={phone}
            disabled={saving}
            aria-invalid={Boolean(errors.phone)}
            onChange={(event) => setPhone(event.target.value)}
          />
          {errors.phone ? (
            <p role="alert" className="text-xs text-destructive">{errors.phone}</p>
          ) : null}
        </div>
        {formError ? (
          <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-destructive">
            {formError}
          </p>
        ) : null}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button asChild variant="outline">
            <Link href="/account">Cancel</Link>
          </Button>
          <Button type="submit" loading={saving}>
            {saving ? "Saving…" : "Save changes"}
          </Button>
        </div>
      </form>
    </div>
  );
}
