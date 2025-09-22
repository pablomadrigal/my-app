import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { createUserGraphClient } from "@/lib/graph-client";
import { authOptions } from "../auth/[...nextauth]/route";
import { MeetingApiResponse } from "@/types/meeting";

export async function GET(_req: NextRequest) {
  console.log("🔍 [API] /api/calls - Request started");
  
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
    
    const client = createUserGraphClient((session as any).accessToken);
    console.log("✅ [API] User Graph client created successfully");
    
    console.log("✅ [API] Getting events for current user");
    
    // Get events using Microsoft Graph API with user permissions
    const events = await client
      .api('/me/events')
      .header('Prefer', 'outlook.timezone="Pacific Standard Time"')
      .get();
    
    console.log("✅ [API] Events retrieved successfully:", {
      totalEvents: events?.value?.length || 0
    });
    
    // Filter for events with online meetings
    const onlineMeetingEvents = events?.value?.filter((event: any) => {
      return event.onlineMeeting && event.onlineMeeting.joinUrl;
    }) || [];
    
    console.log("✅ [API] Online meeting events filtered:", {
      totalOnlineMeetingEvents: onlineMeetingEvents.length,
      filteredFrom: events?.value?.length || 0
    });
    
    // Enhance each meeting with attendance reports
    const enhancedMeetings = await Promise.all(
      onlineMeetingEvents.map(async (event: any) => {
        try {
          // Get the joinWebUrl from the event
          const joinUrl = event.onlineMeeting?.joinUrl;
          
          if (!joinUrl) {
            console.log("⚠️ [API] No joinWebUrl found for event:", event.subject);
            return {
              ...event,
              attendanceReports: [],
              hasAttendanceReports: false
            };
          }
          
          console.log("🔍 [API] Looking up online meeting for event:", event.subject, "joinWebUrl:", joinUrl);
          
          // Get the online meeting by filtering on joinWebUrl
          const onlineMeetingResponse = await client
            .api('/me/onlineMeetings')
            .filter(`JoinWebUrl eq '${joinUrl}'`)
            .get();
          
          const onlineMeeting = onlineMeetingResponse?.value?.[0];
          
          if (!onlineMeeting || !onlineMeeting.id) {
            console.log("⚠️ [API] No online meeting found for joinWebUrl:", event.subject);
            return {
              ...event,
              attendanceReports: [],
              hasAttendanceReports: false,
              onlineMeetingNotFound: true
            };
          }
          
          const meetingId = onlineMeeting.id;
          console.log("✅ [API] Found online meeting ID:", meetingId, "for event:", event.subject);
          
          // Get attendance reports, transcripts, and recordings for this meeting
          const [attendanceReports, transcripts, recordings] = await Promise.all([
            // Get attendance reports
            client
              .api(`/me/onlineMeetings/${meetingId}/attendanceReports`)
              .get()
              .catch(error => {
                console.log("⚠️ [API] Could not fetch attendance reports:", error.message);
                return { value: [] };
              }),
            
            // Get transcripts
            client
              .api(`/me/onlineMeetings/${meetingId}/transcripts`)
              .get()
              .catch(error => {
                console.log("⚠️ [API] Could not fetch transcripts:", error.message);
                return { value: [] };
              }),
            
            // Get recordings
            client
              .api(`/me/onlineMeetings/${meetingId}/recordings`)
              .get()
              .catch(error => {
                console.log("⚠️ [API] Could not fetch recordings:", error.message);
                return { value: [] };
              })
          ]);
          
          console.log("✅ [API] Meeting data retrieved for:", event.subject, {
            attendanceReports: attendanceReports?.value?.length || 0,
            transcripts: transcripts?.value?.length || 0,
            recordings: recordings?.value?.length || 0
          });
          
          return {
            ...event,
            onlineMeetingId: meetingId,
            attendanceReports: attendanceReports?.value || [],
            transcripts: transcripts?.value || [],
            recordings: recordings?.value || [],
            hasAttendanceReports: (attendanceReports?.value?.length || 0) > 0,
            hasTranscripts: (transcripts?.value?.length || 0) > 0,
            hasRecordings: (recordings?.value?.length || 0) > 0
          };
        } catch (error) {
          return {
            ...event,
            attendanceReports: [],
            transcripts: [],
            recordings: [],
            hasAttendanceReports: false,
            hasTranscripts: false,
            hasRecordings: false,
            error: error instanceof Error ? error.message : 'Unknown error'
          };
        }
      })
    );

    
    
    // Filter for meetings that have any meeting data (attendance reports, transcripts, or recordings)
    const meetingsWithData = enhancedMeetings.filter(meeting => 
      meeting.hasAttendanceReports || meeting.hasTranscripts || meeting.hasRecordings
    );
    
    console.log("✅ [API] Enhanced meetings with meeting data:", {
      totalMeetings: enhancedMeetings.length,
      withAttendanceReports: enhancedMeetings.filter(m => m.hasAttendanceReports).length,
      withTranscripts: enhancedMeetings.filter(m => m.hasTranscripts).length,
      withRecordings: enhancedMeetings.filter(m => m.hasRecordings).length,
      withAnyData: meetingsWithData.length,
      filteredOut: enhancedMeetings.length - meetingsWithData.length
    });
    
    return NextResponse.json(meetingsWithData as MeetingApiResponse);
  } catch (error: any) {
    console.error("❌ [API] Error in /api/calls:", {
      message: error?.message,
      code: error?.code,
      status: error?.status,
      statusCode: error?.statusCode,
      response: error?.response ? {
        status: error.response.status,
        statusText: error.response.statusText,
        data: error.response.data
      } : 'No response data',
      stack: error?.stack
    });
    
    // Try to get more details from the error
    if (error?.response?.data) {
      console.error("❌ [API] Microsoft Graph API Error Details:", error.response.data);
    }
    
    return NextResponse.json({ 
      error: error.message,
      details: error.response?.data || 'No additional details',
      status: error.status || error.statusCode
    }, { status: 500 });
  }
}
