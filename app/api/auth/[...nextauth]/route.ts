import NextAuth, { NextAuthOptions } from "next-auth";
import AzureADProvider from "next-auth/providers/azure-ad";

export const authOptions: NextAuthOptions = {
  providers: [
    AzureADProvider({
      clientId: process.env.AZURE_CLIENT_ID!,
      clientSecret: process.env.AZURE_CLIENT_SECRET!,
      tenantId: process.env.AZURE_TENANT_ID!,
      authorization: {
        params: {
          scope: "openid profile email User.Read Calendars.Read OnlineMeetings.Read OnlineMeetings.ReadWrite Team.ReadBasic.All Channel.ReadBasic.All",
        },
      },
    }),
  ],
  callbacks: {
    async jwt({ token, account }) {
      // If it's the first login, save the access_token in the JWT
      if (account) {
        console.log('🔑 [NextAuth] JWT callback - account data:', {
          hasAccessToken: !!account.access_token,
          hasRefreshToken: !!account.refresh_token,
          expiresAt: account.expires_at,
          accountKeys: Object.keys(account)
        });
        token.accessToken = account.access_token;
        token.refreshToken = account.refresh_token;
        token.expiresAt = account.expires_at;
      }
      return token;
    },
    async session({ session, token }) {
      // Pass the accessToken from JWT to the client session
      console.log('🔑 [NextAuth] Session callback - token data:', {
        hasAccessToken: !!token.accessToken,
        hasRefreshToken: !!token.refreshToken,
        expiresAt: token.expiresAt,
        tokenKeys: Object.keys(token)
      });
      
      (session as any).accessToken = token.accessToken;
      (session as any).refreshToken = token.refreshToken;
      (session as any).expiresAt = token.expiresAt;
      if (session.user) {
        (session.user as any).id = token.sub;
      }
      
      console.log('🔑 [NextAuth] Session callback - final session:', {
        hasAccessToken: !!(session as any).accessToken,
        hasUser: !!session.user
      });
      
      return session;
    },
  },
  pages: {
    signIn: '/api/auth/signin',
    error: '/api/auth/error',
  },
  session: {
    strategy: 'jwt',
  },
};

const handler = NextAuth(authOptions);

export { handler as GET, handler as POST };
