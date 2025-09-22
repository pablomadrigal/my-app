import { getIronSession, type SessionOptions, type IronSession } from "iron-session";

type SessionData = {
  accessToken?: string;
  user?: { id?: string; displayName?: string; mail?: string };
};

export type AppSession = IronSession<SessionData>;

const password = process.env.SESSION_PASSWORD ?? "";

export const sessionOptions: SessionOptions = {
  password,
  cookieName: "mensis_session",
  cookieOptions: {
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
  },
};

export async function getSession(cookieStore: any): Promise<AppSession> {
  console.log("🍪 [Session] Getting session from cookie store");
  const awaitedCookieStore = await cookieStore;
  const session = await getIronSession<AppSession>(awaitedCookieStore, sessionOptions);
  
  console.log("👤 [Session] Session retrieved:", {
    hasAccessToken: !!session.accessToken,
    hasUser: !!session.user,
    userId: session.user?.id,
    userDisplayName: session.user?.displayName,
    userMail: session.user?.mail
  });
  
  return session;
}


