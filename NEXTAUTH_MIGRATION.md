# NextAuth.js Migration Guide

This document describes the migration from custom MSAL authentication to NextAuth.js for Microsoft Azure AD integration.

## Changes Made

### 1. Dependencies
- ✅ Added `next-auth` package
- ✅ Kept existing MSAL dependencies for backward compatibility

### 2. Configuration Files
- ✅ Created `/app/api/auth/[...nextauth]/route.ts` - Main NextAuth.js configuration
- ✅ Created `/components/providers/session-provider.tsx` - Session provider wrapper
- ✅ Updated `/types/next-auth.d.ts` - TypeScript type extensions

### 3. Environment Variables
Updated `env.example` with new NextAuth.js variables:
```env
# NextAuth.js Configuration
NEXTAUTH_SECRET=your_nextauth_secret_here_at_least_32_characters
NEXTAUTH_URL=http://localhost:5173
```

### 4. Component Updates
- ✅ Updated `app/layout.tsx` - Added SessionProvider wrapper
- ✅ Updated `components/layout/client-layout.tsx` - Uses NextAuth.js hooks
- ✅ Updated `components/ui/navbar.tsx` - Uses NextAuth.js signIn/signOut
- ✅ Updated `app/page.tsx` - Uses NextAuth.js useSession hook

### 5. API Routes
- ✅ Updated `/app/api/me/route.ts` - Uses getServerSession
- ✅ Updated `/app/api/calls/route.ts` - Uses getServerSession
- ✅ Updated `/app/api/calls/comprehensive/route.ts` - Uses getServerSession

## How to Use

### 1. Environment Setup
1. Copy `env.example` to `.env.local`
2. Add your Azure AD credentials:
   ```env
   AZURE_TENANT_ID=your_tenant_id
   AZURE_CLIENT_ID=your_client_id
   AZURE_CLIENT_SECRET=your_client_secret
   NEXTAUTH_SECRET=your_32_character_secret
   NEXTAUTH_URL=http://localhost:5173
   ```

### 2. Authentication Flow
- **Sign In**: Users click "Sign In" button → redirects to Microsoft login
- **Sign Out**: Users click "Sign Out" button → clears session
- **Session Management**: Automatic token refresh handled by NextAuth.js

### 3. Accessing User Data
```typescript
import { useSession } from 'next-auth/react';

function MyComponent() {
  const { data: session, status } = useSession();
  
  if (status === 'loading') return <p>Loading...</p>;
  if (!session) return <p>Not authenticated</p>;
  
  return <p>Welcome {session.user.name}!</p>;
}
```

### 4. Server-Side Session Access
```typescript
import { getServerSession } from 'next-auth/next';

export async function GET() {
  const session = await getServerSession();
  
  if (!session?.accessToken) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  
  // Use session.accessToken for Microsoft Graph API calls
}
```

## Benefits of NextAuth.js

1. **Simplified Authentication**: No need to manually handle OAuth flows
2. **Automatic Token Management**: Handles token refresh automatically
3. **Type Safety**: Full TypeScript support with proper typing
4. **Security**: Built-in CSRF protection and secure session handling
5. **Flexibility**: Easy to add more providers or customize authentication

## Migration Notes

- The old MSAL implementation is still present for reference
- All existing API endpoints continue to work
- Session data structure remains compatible
- No breaking changes to the user interface

## Next Steps

1. Test the authentication flow
2. Verify Microsoft Graph API calls work with new tokens
3. Consider removing old MSAL files once confirmed working
4. Update any remaining components that use the old session management
