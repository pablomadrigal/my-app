"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader } from "../components/ui/card";
import Loading from "../components/ui/loading";

function LoginView() {
  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="text-center">
          <div className="mb-8">
            <div className="w-16 h-16 bg-primary rounded-2xl flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-primary-foreground" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M3 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm0 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm0 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm0 4a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1z" clipRule="evenodd" />
              </svg>
            </div>
            <h1 className="text-4xl font-bold text-foreground mb-4">
              Teams Integration
            </h1>
            <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
              Seamlessly integrate with Microsoft Teams to manage your meetings, recordings, and transcriptions
            </p>
          </div>

          <Card className="max-w-md mx-auto">
            <CardHeader>
              <h2 className="text-2xl font-semibold text-center">Get Started</h2>
              <p className="text-muted-foreground text-center">
                Connect your Microsoft account to access your Teams data
              </p>
            </CardHeader>
            <CardContent>
              <Link 
                href="/api/auth/login" 
                className="btn btn-primary btn-lg w-full"
              >
                <svg className="w-5 h-5 mr-2" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M3 3a1 1 0 000 2v8a2 2 0 002 2h2.586l-1.293 1.293a1 1 0 101.414 1.414L10 15.414l2.293 2.293a1 1 0 001.414-1.414L12.414 15H15a2 2 0 002-2V5a1 1 0 100-2H3zm11.707 4.707a1 1 0 00-1.414-1.414L10 9.586 8.707 8.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
                Connect with Microsoft
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function AuthenticatedView({ user }: { user: any }) {
  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="text-center mb-12">
          <div className="w-16 h-16 bg-primary/10 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <span className="text-2xl font-bold text-primary">
              {user?.displayName?.charAt(0) || user?.mail?.charAt(0) || 'U'}
            </span>
          </div>
          <h1 className="text-4xl font-bold text-foreground mb-4">
            Welcome back, {user?.displayName || 'User'}!
          </h1>
          <p className="text-xl text-muted-foreground">
            Manage your Teams meetings and recordings
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-12">
          <Card hover className="text-center">
            <CardHeader>
              <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center mx-auto mb-4">
                <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold">My Calls</h3>
              <p className="text-muted-foreground">
                View your Teams meeting history and recordings
              </p>
            </CardHeader>
            <CardContent>
              <Link href="/calls" className="btn btn-primary w-full">
                View My Calls
              </Link>
            </CardContent>
          </Card>

          <Card hover className="text-center">
            <CardHeader>
              <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center mx-auto mb-4">
                <svg className="w-6 h-6 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold">Admin Panel</h3>
              <p className="text-muted-foreground">
                Access employee meeting data and analytics
              </p>
            </CardHeader>
            <CardContent>
              <Link href="/admin" className="btn btn-outline w-full">
                Admin Access
              </Link>
            </CardContent>
          </Card>

          <Card hover className="text-center md:col-span-2 lg:col-span-1">
            <CardHeader>
              <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center mx-auto mb-4">
                <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold">Sign Out</h3>
              <p className="text-muted-foreground">
                Securely disconnect from your account
              </p>
            </CardHeader>
            <CardContent>
              <Link href="/api/auth/logout" className="btn btn-ghost w-full">
                Sign Out
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

export default function Home() {
  const [user, setUser] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    console.log("🔍 [Frontend] Home page - checking authentication");
    
    fetch("/api/me", { cache: "no-store" })
      .then((res) => {
        console.log("📊 [Frontend] /api/me response:", {
          status: res.status,
          ok: res.ok,
          statusText: res.statusText
        });
        return res.ok ? res.json() : null;
      })
      .then((data) => {
        console.log("👤 [Frontend] User data received:", {
          hasUser: !!data,
          userId: data?.id,
          userDisplayName: data?.displayName
        });
        if (mounted) setUser(data);
      })
      .catch((error) => {
        console.error("❌ [Frontend] Error checking authentication:", error);
        if (mounted) setUser(null);
      })
      .finally(() => {
        console.log("✅ [Frontend] Authentication check completed");
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  // Show loading state while checking authentication
  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loading message="Verifying authentication..." size="lg" />
      </div>
    );
  }

  // Show login page if no user is authenticated
  if (!user) {
    return <LoginView />;
  }

  // Show authenticated view if user is logged in
  return <AuthenticatedView user={user} />;
}
