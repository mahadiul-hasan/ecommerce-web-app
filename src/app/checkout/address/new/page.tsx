"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { Address } from "@/lib/placeholder-commerce";
import { cn } from "@/lib/utils";

// Add-address page (Phase 2). Create/edit forms live on their own page
// (UI rule) - never an inline modal on the checkout page. Placeholder
// save: the address is handed back to checkout via sessionStorage until
// the address book is wired to user-service through the gateway.

const ADDRESS_LABELS = ["Home", "Office", "Other"] as const;

interface FormState {
  label: string;
  fullName: string;
  phone: string;
  addressLine: string;
  area: string;
  district: string;
  postalCode: string;
  isDefault: boolean;
}

const INITIAL_STATE: FormState = {
  label: "Home",
  fullName: "",
  phone: "",
  addressLine: "",
  area: "",
  district: "",
  postalCode: "",
  isDefault: false,
};

function validate(form: FormState): Partial<Record<keyof FormState, string>> {
  const errors: Partial<Record<keyof FormState, string>> = {};
  if (!form.fullName.trim()) errors.fullName = "Full name is required.";
  if (!/^01[3-9]\d{8}$/.test(form.phone.replace(/[\s-]/g, ""))) {
    errors.phone = "Enter a valid mobile number (e.g. 01700000000).";
  }
  if (!form.addressLine.trim()) errors.addressLine = "Address is required.";
  if (!form.area.trim()) errors.area = "Area is required.";
  if (!form.district.trim()) errors.district = "District is required.";
  if (form.postalCode.trim() && !/^\d{4}$/.test(form.postalCode.trim())) {
    errors.postalCode = "Postal code must be 4 digits.";
  }
  return errors;
}

export default function NewAddressPage() {
  const router = useRouter();
  const [form, setForm] = useState<FormState>(INITIAL_STATE);
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  const [saving, setSaving] = useState(false);

  function update<K extends keyof FormState>(field: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const validationErrors = validate(form);
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) return;

    setSaving(true);
    // Simulated save (spinner + disabled while pending).
    setTimeout(() => {
      const address: Address = {
        id: `addr-${crypto.randomUUID().slice(0, 8)}`,
        label: form.label,
        fullName: form.fullName.trim(),
        phone: form.phone.trim(),
        addressLine: form.addressLine.trim(),
        area: form.area.trim(),
        district: form.district.trim(),
        postalCode: form.postalCode.trim() || null,
        isDefault: form.isDefault,
      };
      try {
        sessionStorage.setItem("placeholder-new-address", JSON.stringify(address));
      } catch {
        // Storage unavailable - checkout falls back to the saved list.
      }
      router.push("/checkout");
    }, 700);
  }

  const fieldError = (field: keyof FormState) =>
    errors[field] ? (
      <p role="alert" className="text-xs text-destructive">
        {errors[field]}
      </p>
    ) : null;

  return (
    <div className="mx-auto max-w-2xl space-y-6 px-4 py-6">
      <div>
        <Button asChild variant="ghost" size="sm" className="-ml-3">
          <Link href="/checkout">
            <ArrowLeft aria-hidden /> Back to checkout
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
                onClick={() => update("label", label)}
              >
                {label}
              </Button>
            ))}
          </div>
        </fieldset>

        <div className="grid gap-5 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="fullName">Full name</Label>
            <Input
              id="fullName"
              autoComplete="name"
              placeholder="Your full name"
              value={form.fullName}
              onChange={(event) => update("fullName", event.target.value)}
              aria-invalid={Boolean(errors.fullName)}
              disabled={saving}
            />
            {fieldError("fullName")}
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
          <Label htmlFor="addressLine">Address</Label>
          <Input
            id="addressLine"
            autoComplete="street-address"
            placeholder="House, road, block"
            value={form.addressLine}
            onChange={(event) => update("addressLine", event.target.value)}
            aria-invalid={Boolean(errors.addressLine)}
            disabled={saving}
          />
          {fieldError("addressLine")}
        </div>

        <div className="grid gap-5 sm:grid-cols-3">
          <div className="space-y-2">
            <Label htmlFor="area">Area</Label>
            <Input
              id="area"
              placeholder="e.g. Dhanmondi"
              value={form.area}
              onChange={(event) => update("area", event.target.value)}
              aria-invalid={Boolean(errors.area)}
              disabled={saving}
            />
            {fieldError("area")}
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

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button asChild variant="outline">
            <Link href="/checkout">Cancel</Link>
          </Button>
          <Button type="submit" loading={saving}>
            {saving ? "Saving…" : "Save address"}
          </Button>
        </div>
      </form>
    </div>
  );
}
