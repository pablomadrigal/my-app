import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { cookies } from "next/headers";

export async function GET(req: NextRequest) {
  const cookieStore = await cookies();
  const session = await getSession(cookieStore);
  await session.destroy();

  // Redirect back to home page instead of Microsoft logout
  return NextResponse.redirect(new URL('/', req.url));
}


