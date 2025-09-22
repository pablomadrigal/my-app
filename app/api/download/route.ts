import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "../auth/[...nextauth]/route";

// This API route acts as a secure proxy to download the transcript.
// The client-side will call this route instead of Microsoft Graph directly.

export async function POST(req: NextRequest) {
  console.log("🔍 [API] /api/download - Download request started");
  
  try {
    // Get the current user session
    const session = await getServerSession(authOptions);
    console.log("👤 [API] Session check:", {
      hasUser: !!session?.user,
      hasAccessToken: !!(session as any)?.accessToken,
      userEmail: session?.user?.email,
      userId: (session?.user as any)?.id
    });
    
    if (!session?.user) {
      console.log("❌ [API] No user in session");
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    
    if (!(session as any)?.accessToken) {
      console.log("❌ [API] No access token in session");
      return NextResponse.json({ error: 'No access token found. Please sign out and sign back in.' }, { status: 401 });
    }

    // Parse the request body to get the download URL and content type
    const body = await req.json();
    const { url, contentType = 'transcript', meetingSubject } = body;

    console.log("📋 [API] Request body received:", {
      url: url?.substring(0, 100) + '...',
      contentType,
      meetingSubject,
      hasMeetingSubject: !!meetingSubject
    });

    if (!url || !url.startsWith('https://graph.microsoft.com')) {
      console.log("❌ [API] Invalid URL provided:", url);
      return NextResponse.json({ error: 'A valid URL from Microsoft Graph is required.' }, { status: 400 });
    }

    console.log("📥 [API] Downloading", contentType, "from URL:", url);

    // Set appropriate Accept header based on content type
    const acceptHeader = contentType === 'recording' 
      ? 'application/octet-stream' 
      : 'text/vtt';

    const headers = {
      'Authorization': `Bearer ${(session as any).accessToken}`,
      'Accept': acceptHeader
    };

    console.log("🔗 [API] Making request with headers:", headers);

    // Fetch the file from the Microsoft Graph URL
    const microsoftGraphResponse = await fetch(url, { headers });

    // Check if the request to Microsoft Graph was successful
    if (!microsoftGraphResponse.ok) {
      const errorText = await microsoftGraphResponse.text();
      console.error("❌ [API] Microsoft Graph API Error:", errorText);
      return NextResponse.json({
        error: `Failed to fetch from Microsoft Graph: ${microsoftGraphResponse.statusText}`
      }, { status: microsoftGraphResponse.status });
    }

    // Get the file content as a Blob
    const fileBlob = await microsoftGraphResponse.blob();
    const fileBuffer = Buffer.from(await fileBlob.arrayBuffer());

    console.log("✅ [API]", contentType, "downloaded successfully, size:", fileBuffer.length, "bytes");

    // Set the headers for the response to trigger a download in the browser.
    // Determine content type and filename based on the contentType parameter
    let mimeType: string;
    let fileExtension: string;
    let filename: string;

    // Generate clean filename from meeting subject
    let cleanSubject: string;
    
    if (meetingSubject && meetingSubject.trim()) {
      cleanSubject = meetingSubject.replace(/[^a-zA-Z0-9\s-_]/g, '').replace(/\s+/g, '_').substring(0, 50);
    } else {
      // Fallback: try to extract a meaningful name from the URL or use generic name
      const urlParts = url.split('/');
      const lastPart = urlParts[urlParts.length - 1];
      
      if (lastPart && lastPart.includes('transcript') || lastPart.includes('recording')) {
        cleanSubject = `meeting_${Date.now()}`;
      } else {
        cleanSubject = 'meeting';
      }
    }

    console.log("📝 [API] Filename generation:", {
      originalSubject: meetingSubject,
      cleanSubject,
      contentType
    });

    if (contentType === 'recording') {
      mimeType = 'video/mp4';
      fileExtension = 'mp4';
      filename = `${cleanSubject}.${fileExtension}`;
    } else {
      // Default to transcript (VTT format)
      mimeType = 'text/vtt';
      fileExtension = 'vtt';
      filename = `${cleanSubject}.${fileExtension}`;
    }

    console.log("📁 [API] Final filename:", filename);

    const response = new NextResponse(fileBuffer);
    response.headers.set('Content-Type', mimeType);
    
    // Use standard Content-Disposition format that browsers respect
    const encodedFilename = encodeURIComponent(filename);
    const contentDisposition = `attachment; filename="${filename}"; filename*=UTF-8''${encodedFilename}`;
    response.headers.set('Content-Disposition', contentDisposition);
    
    response.headers.set('Content-Length', fileBuffer.length.toString());
    
    console.log("📤 [API] Response headers set:", {
      'Content-Type': mimeType,
      'Content-Disposition': contentDisposition,
      'Content-Length': fileBuffer.length.toString()
    });

    return response;

  } catch (error: any) {
    console.error("❌ [API] Error in /api/download:", {
      message: error?.message,
      stack: error?.stack
    });
    
    return NextResponse.json({ 
      error: 'An internal server error occurred.',
      details: error.message
    }, { status: 500 });
  }
}
