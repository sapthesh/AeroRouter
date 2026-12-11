"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { useAuthStore } from "@/shared/stores/authStore";
import LoadingLogo from "@/shared/components/LoadingLogo";

function LoginContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user, token } = useAuthStore();
  const [status, setStatus] = useState("loading"); // loading, authenticated, unauthenticated

  useEffect(() => {
    // Read token from URL first (for OAuth callback), then fall back to store
    const urlToken = searchParams.get("token");
    const urlError = searchParams.get("error");

    if (urlError) {
      setStatus("unauthenticated");
      return;
    }

    if (urlToken) {
      // Token present in URL — let auth store process it
      setStatus("authenticated");
      return;
    }

    // Check if already authenticated
    if (token && user) {
      setStatus("authenticated");
    } else {
      setStatus("unauthenticated");
    }
  }, [searchParams, token, user]);

  useEffect(() => {
    if (status === "authenticated") {
      router.replace("/dashboard");
    }
  }, [status, router]);

  if (status === "loading") {
    return <LoadingLogo />;
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-bg p-6">
      <div className="w-full max-w-md space-y-6">
        {/* Logo and title */}
        <div className="text-center space-y-2">
          <div className="size-16 mx-auto rounded-2xl bg-primary/10 flex items-center justify-center">
            <span className="material-symbols-outlined text-4xl text-primary">lock</span>
          </div>
          <h1 className="text-2xl font-bold">Authentication Required</h1>
          <p className="text-text-muted">
            {status === "authenticated"
              ? "Redirecting to dashboard..."
              : "Please authenticate to access the dashboard"}
          </p>
        </div>

        {/* Auth buttons */}
        <div className="space-y-3">
          <button
            onClick={() => router.push("/dashboard")}
            className="w-full h-11 rounded-lg bg-primary text-white font-medium hover:bg-primary-hover transition-colors flex items-center justify-center gap-2"
          >
            <span className="material-symbols-outlined">login</span>
            Go to Dashboard
          </button>
          <button
            onClick={() => router.push("/")}
            className="w-full h-11 rounded-lg border border-border bg-surface text-text-main font-medium hover:bg-bg-alt transition-colors"
          >
            Back to Home
          </button>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<LoadingLogo />}>
      <LoginContent />
    </Suspense>
  );
}
