import { NextRequest, NextResponse } from "next/server";
import axios from "axios";
import { getMsalClient, GRAPH_ENDPOINT } from "@/lib/msal";

export async function POST(req: NextRequest) {
  const body = await req.formData();
  const userEmail = body.get("userEmail")?.toString();
  if (!userEmail) {
    return NextResponse.json({ error: "El email del empleado es requerido" }, { status: 400 });
  }

  try {
    const cca = getMsalClient();
    const tokenResponse = await cca.acquireTokenByClientCredential({ scopes: ["https://graph.microsoft.com/.default"] });
    const appToken = tokenResponse?.accessToken;
    if (!appToken) {
      return NextResponse.json({ error: "No application token" }, { status: 500 });
    }

    const userResponse = await axios.get(`${GRAPH_ENDPOINT}/users/${encodeURIComponent(userEmail)}`, {
      headers: { Authorization: `Bearer ${appToken}` },
    });
    const userId = userResponse.data.id;

    const callsResponse = await axios.get(`${GRAPH_ENDPOINT}/users/${userId}/communications/callRecords`, {
      headers: { Authorization: `Bearer ${appToken}` },
    });

    return NextResponse.json(callsResponse.data);
  } catch (error: any) {
    const message = error?.response?.data || error?.message || "Error en la funcionalidad de administrador.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}


