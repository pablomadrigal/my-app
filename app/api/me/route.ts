import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { cookies } from "next/headers";

export async function GET(_req: NextRequest) {
  console.log("🔍 [API] /api/me - Request started");
  
  try {
    const cookieStore = await cookies();
    console.log("🍪 [API] Cookie store obtained for /api/me");
    
    const session = await getSession(cookieStore);
    console.log("👤 [API] Session check for /api/me:", {
      hasUser: !!session.user,
      hasAccessToken: !!session.accessToken,
      userId: session.user?.id,
      userDisplayName: session.user?.displayName
    });
    
    if (!session.user) {
      console.log("❌ [API] No user in session - returning null");
      return NextResponse.json(null);
    }
    
    console.log("✅ [API] User found in session - returning user data");
    return NextResponse.json(session.user);
  } catch (error: any) {
    console.error("❌ [API] Error in /api/me:", {
      message: error?.message,
      stack: error?.stack
    });
    return NextResponse.json(null);
  }
}


