import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "../auth/[...nextauth]/route";

export async function GET(_req: NextRequest) {
  console.log("🔍 [API] /api/me - Request started");
  
  try {
    const session = await getServerSession(authOptions);
    console.log("👤 [API] Session check for /api/me:", {
      hasUser: !!session?.user,
      hasAccessToken: !!(session as any)?.accessToken,
      userEmail: session?.user?.email,
      userDisplayName: session?.user?.name,
      fullSession: session
    });
    
    if (!session?.user) {
      console.log("❌ [API] No user in session - returning null");
      return NextResponse.json(null);
    }
    
    console.log("✅ [API] User found in session - returning user data with access token");
    return NextResponse.json({
      ...session.user,
      accessToken: (session as any).accessToken
    });
  } catch (error: any) {
    console.error("❌ [API] Error in /api/me:", {
      message: error?.message,
      stack: error?.stack
    });
    return NextResponse.json(null);
  }
}


