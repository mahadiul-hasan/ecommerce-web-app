"use client";

import { Suspense, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { SignInRequired } from "@/components/service-unavailable";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { addAddress } from "@/lib/api";
import { errorMessage, isAuthError } from "@/lib/graphql";
import { safeNextPath, useAuth } from "@/lib/use-auth";
import { cn } from "@/lib/utils";

// Add-address page. Create/edit forms live on their own page (UI rule) -
// never an inline modal. Saves via the gateway addAddress mutation
// (AddressInput: label, recipientName, phone, line1, line2, city,
// district, postalCode, isDefault), then returns to checkout (or
// ?returnTo=/account when adding from the account page).

const ADDRESS_LABELS = ["Home", "Office", "Other"] as const;

interface FormState {
  label: string;
  recipientName: string;
  phone: string;
  line1: string;
  line2: string;
  city: string;
  district: string;
  postalCode: string;
  isDefault: boolean;
}

const INITIAL_STATE: FormState = {
  label: "Home",
  recipientName: "",
  phone: "",
  line1: "",
  line2: "",
  city: "",
  district: "",
  postalCode: "",
  isDefault: false,
};

function validate(form: FormState): Partial<Record<keyof FormState, string>> {
  const errors: Partial<Record<keyof FormState, string>> = {};
  if (!form.recipientName.trim()) errors.recipientName = "Full name is required.";
  if (!/^01[3-9]\d{8}$/.test(form.phone.replace(/[\s-]/g, ""))) {
    errors.phone = "Enter a valid mobile number (e.g. 01700000000).";
  }
  if (!form.line1.trim()) errors.line1 = "Address is required.";
  if (!form.city.trim()) errors.city = "City / area is required.";
  if (!form.district.trim()) errors.district = "District is required.";
  if (form.postalCode.trim() && !/^\d{4}$/.test(form.postalCode.trim())) {
    errors.postalCode = "Postal code must be 4 digits.";
  }
  return errors;
}

function NewAddressForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { ready, isSignedIn } = useAuth();
  const returnTo = safeNextPath(searchParams.get("returnTo"), "/checkout");
  const [form, setForm] = useState<FormState>(INITIAL_STATE);
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [saving, setSaving] = useState(false);

  function update<K extends keyof FormState>(field: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    const validationErrors = validate(form);
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) return;

    setSaving(true);
    setFormError(null);
    try {
      await addAddress({
        label: form.label,
        recipientName: form.recipientName.trim(),
        phone: form.phone.trim(),
        line1: form.line1.trim(),
        line2: form.line2.trim() || null,
        city: form.city.trim(),
        district: form.district.trim(),
        postalCode: form.postalCode.trim() || null,
        isDefault: form.isDefault,
      });
      router.push(returnTo);
      router.refresh();
    } catch (error) {
      if (isAuthError(error)) setSessionExpired(true);
      setFormError(errorMessage(error));
      setSaving(false);
    }
  }

  const fieldError = (field: keyof FormState) =>
    errors[field] ? (
      <p role="alert" className="text-xs text-destructive">
        {errors[field]}
      </p>
    ) : null;

  if (!ready) {
    return (
      <div className="mx-auto max-w-2xl space-y-6 px-4 py-6" aria-busy="true" aria-label="Loading">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  if (!isSignedIn || sessionExpired) {
    return (
      <div className="mx-auto max-w-2xl space-y-6 px-4 py-6">
        <h1 className="text-2xl font-bold">Add New Address</h1>
        <SignInRequired
          next={`/checkout/address/new?returnTo=${encodeURIComponent(returnTo)}`}
          message="Sign in to save a delivery address to your account."
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6 px-4 py-6">
      <div>
        <Button asChild variant="ghost" size="sm" className="-ml-3">
          <Link href={returnTo}>
            <ArrowLeft aria-hidden /> Back
          </Link>
        </Button>
        <h1 className="mt-1 text-2xl font-bold">Add New Address</h1>
      </div>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="space-y-5 rounded-lg border bg-card p-4 shadow-sm sm:p-6"
      >
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">Address label</legend>
          <div className="flex flex-wrap gap-2">
            {ADDRESS_LABELS.map((label) => (
              <Button
                key={label}
                type="button"
                variant={form.label === label ? "default" : "outline"}
                aria-pressed={form.label === label}
                disabled={saving}
                onClick={() => update("label", label)}
              >
                {label}
              </Button>
            ))}
          </div>
        </fieldset>

        <div className="grid gap-5 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="recipientName">Full name</Label>
            <Input
              id="recipientName"
              autoComplete="name"
              placeholder="Your full name"
              value={form.recipientName}
              onChange={(event) => update("recipientName", event.target.value)}
              aria-invalid={Boolean(errors.recipientName)}
              disabled={saving}
            />
            {fieldError("recipientName")}
          </div>
          <div className="space-y-2">
            <Label htmlFor="phone">Mobile number</Label>
            <Input
              id="phone"
              type="tel"
              autoComplete="tel"
              inputMode="tel"
              placeholder="01700000000"
              value={form.phone}
              onChange={(event) => update("phone", event.target.value)}
              aria-invalid={Boolean(errors.phone)}
              disabled={saving}
            />
            {fieldError("phone")}
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="line1">Address</Label>
          <Input
            id="line1"
            autoComplete="address-line1"
            placeholder="House, road, block"
            value={form.line1}
            onChange={(event) => update("line1", event.target.value)}
            aria-invalid={Boolean(errors.line1)}
            disabled={saving}
          />
          {fieldError("line1")}
        </div>

        <div className="space-y-2">
          <Label htmlFor="line2">Area / landmark (optional)</Label>
          <Input
            id="line2"
            autoComplete="address-line2"
            placeholder="e.g. Near Dhanmondi Lake"
            value={form.line2}
            onChange={(event) => update("line2", event.target.value)}
            disabled={saving}
          />
        </div>

        <div className="grid gap-5 sm:grid-cols-3">
          <div className="space-y-2">
            <Label htmlFor="city">City / area</Label>
            <Input
              id="city"
              autoComplete="address-level2"
              placeholder="e.g. Dhanmondi, Dhaka"
              value={form.city}
              onChange={(event) => update("city", event.target.value)}
              aria-invalid={Boolean(errors.city)}
              disabled={saving}
            />
            {fieldError("city")}
          </div>
          <div className="space-y-2">
            <Label htmlFor="district">District</Label>
            <Input
              id="district"
              placeholder="e.g. Dhaka"
              value={form.district}
              onChange={(event) => update("district", event.target.value)}
              aria-invalid={Boolean(errors.district)}
              disabled={saving}
            />
            {fieldError("district")}
          </div>
          <div className="space-y-2">
            <Label htmlFor="postalCode">Postal code (optional)</Label>
            <Input
              id="postalCode"
              inputMode="numeric"
              placeholder="1205"
              value={form.postalCode}
              onChange={(event) => update("postalCode", event.target.value)}
              aria-invalid={Boolean(errors.postalCode)}
              disabled={saving}
            />
            {fieldError("postalCode")}
          </div>
        </div>

        {/* On/off control = sliding switch (UI rule), never a checkbox. */}
        <div className="flex items-center justify-between gap-3 rounded-md border px-3 py-1">
          <Label htmlFor="isDefault" className={cn("cursor-pointer")}>
            Set as default address
          </Label>
          <Switch
            id="isDefault"
            ariaLabel="Set as default address"
            checked={form.isDefault}
            onCheckedChange={(checked) => update("isDefault", checked)}
            disabled={saving}
          />
        </div>

        {formError ? (
          <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-destructive">
            {formError}
          </p>
        ) : null}

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button asChild variant="outline">
            <Link href={returnTo}>Cancel</Link>
          </Button>
          <Button type="submit" loading={saving}>
            {saving ? "Saving…" : "Save address"}
          </Button>
        </div>
      </form>
    </div>
  );
}

export default function NewAddressPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-2xl space-y-6 px-4 py-6" aria-busy="true" aria-label="Loading">
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-96 w-full" />
        </div>
      }
    >
      <NewAddressForm />
    </Suspense>
  );
}
