import { NextRequest, NextResponse } from "next/server";
import { SCOPES, REDIRECT_URI, getMsalClient } from "@/lib/msal";

export async function GET(_req: NextRequest) {
  const cca = getMsalClient();
  const authCodeUrlParameters = {
    scopes: SCOPES,
    redirectUri: REDIRECT_URI,
    prompt:"consent"
  };

  const authUrl = await cca.getAuthCodeUrl(authCodeUrlParameters);
  return NextResponse.redirect(authUrl);
}


