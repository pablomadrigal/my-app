import { NextRequest, NextResponse } from "next/server";
import axios from "axios";
import { getMsalClient, SCOPES, REDIRECT_URI, GRAPH_ENDPOINT } from "@/lib/msal";
import { getSession } from "@/lib/session";
import { cookies } from "next/headers";

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");
  if (!code) {
    return NextResponse.json({ error: "Missing code" }, { status: 400 });
  }

  const cca = getMsalClient();
  const tokenRequest = {
    code,
    scopes: SCOPES,
    redirectUri: REDIRECT_URI,
  };

  try {
    const response = await cca.acquireTokenByCode(tokenRequest);
    const accessToken = response?.accessToken;
    if (!accessToken) {
      return NextResponse.json({ error: "No access token" }, { status: 500 });
    }

    const me = await axios.get(`${GRAPH_ENDPOINT}/me`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    const cookieStore = await cookies();
    const session = await getSession(cookieStore);
    session.accessToken = accessToken;
    session.user = { id: me.data.id, displayName: me.data.displayName, mail: me.data.mail };
    await session.save();

    return NextResponse.redirect(new URL("/", req.url));
  } catch (error: any) {
    const message = error?.response?.data || error?.message || "Auth error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}


