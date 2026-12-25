import { Suspense } from "react";

import { AuthForm } from "@/components/auth-form";
import { Skeleton } from "@/components/ui/skeleton";

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-md px-4 py-10" aria-busy="true" aria-label="Loading registration">
          <Skeleton className="h-96 w-full" />
        </div>
      }
    >
      <AuthForm mode="register" />
    </Suspense>
  );
}
