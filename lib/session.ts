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
  const awaitedCookieStore = await cookieStore;
  const session = await getIronSession<AppSession>(awaitedCookieStore, sessionOptions);
   
  return session;
}


