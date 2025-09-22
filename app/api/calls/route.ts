import { NextRequest, NextResponse } from "next/server";
import axios from "axios";
import { GRAPH_ENDPOINT } from "@/lib/msal";
import { getSession } from "@/lib/session";
import { cookies } from "next/headers";

export async function GET(_req: NextRequest) {
  console.log("🔍 [API] /api/calls - Request started");
  
  try {
    const cookieStore = await cookies();
    const session = await getSession(cookieStore);
    
    if (!session.accessToken) {
      console.log("❌ [API] No access token found - returning 401");
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    console.log("✅ [API] Access token found, making comprehensive Graph API calls");
    
    // Get Teams data only
    const joinedTeamsResponse = await axios.get(`${GRAPH_ENDPOINT}/me/joinedTeams`, {
      headers: { Authorization: `Bearer ${session.accessToken}` },
    }).catch(error => {
      console.log("⚠️ [API] Could not fetch joined teams:", error.message);
      return { data: { value: [] } };
    });
    
    console.log("🌐 [API] Teams API calls completed:", {
      joinedTeams: joinedTeamsResponse.data?.value?.length || 0
    });

    // Get transcript list using getAllTranscripts endpoint (last 2 weeks)
    const endDateTime = new Date().toISOString();
    const startDateTime = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString(); // 14 days ago
    
    const transcriptResponse = await axios.get(
      `${GRAPH_ENDPOINT}/users/${session.user?.id}/onlineMeetings/getAllTranscripts(meetingOrganizerUserId='${session.user?.id}',startDateTime=${startDateTime},endDateTime=${endDateTime})`,
      { headers: { Authorization: `Bearer ${session.accessToken}` } }
    ).catch(error => {
      console.log("⚠️ [API] Could not fetch transcripts:", error.message);
      console.log("⚠️ [API] Error details:", error.response?.data);
      return { data: { value: [] } };
    });
    
    const transcripts = transcriptResponse.data?.value || [];
    console.log("🔍 [API] Found transcripts:", transcripts.length);
    
    // Get Teams call history and meeting attendance
    const callHistoryResponse = await axios.get(
      `${GRAPH_ENDPOINT}/communications/callRecords`,
      { headers: { Authorization: `Bearer ${session.accessToken}` } }
    ).catch(error => {
      console.log("⚠️ [API] Could not fetch call records:", error.message);
      return { data: { value: [] } };
    });
    
    const callRecords = callHistoryResponse.data?.value || [];
    console.log("🔍 [API] Found call records:", callRecords.length);
    
    // Get Teams meeting attendance reports
    const attendanceReportsResponse = await axios.get(
      `${GRAPH_ENDPOINT}/me/onlineMeetings`,
      { headers: { Authorization: `Bearer ${session.accessToken}` } }
    ).catch(error => {
      console.log("⚠️ [API] Could not fetch online meetings:", error.message);
      return { data: { value: [] } };
    });
    
    const onlineMeetings = attendanceReportsResponse.data?.value || [];
    console.log("🔍 [API] Found online meetings:", onlineMeetings.length);
    
    // Process call records to get Teams calls the user attended
    const attendedCalls = callRecords.filter((call: any) => {
      // Filter for calls where the user was a participant
      return call.participants?.some((participant: any) => 
        participant.identity?.user?.id === session.user?.id ||
        participant.identity?.user?.displayName === session.user?.displayName
      );
    });
    console.log("🔍 [API] Found attended calls:", attendedCalls.length);
    
    const processedCalls = attendedCalls.map((call: any) => {
      const startTime = call.startDateTime;
      const endTime = call.endDateTime;
      const duration = startTime && endTime ? 
        Math.round((new Date(endTime).getTime() - new Date(startTime).getTime()) / (1000 * 60)) : 0;
      
      return {
        id: call.id,
        subject: call.subject || 'Teams Call',
        start: {
          dateTime: startTime,
          timeZone: 'UTC'
        },
        end: {
          dateTime: endTime,
          timeZone: 'UTC'
        },
        isOnlineMeeting: true,
        onlineMeeting: {
          joinUrl: call.joinWebUrl,
          joinWebUrl: call.joinWebUrl
        },
        organizer: call.organizer ? {
          emailAddress: {
            name: call.organizer.identity?.user?.displayName || 'Unknown',
            address: call.organizer.identity?.user?.id || ''
          }
        } : undefined,
        attendees: call.participants?.map((participant: any) => ({
          emailAddress: {
            name: participant.identity?.user?.displayName || 'Unknown',
            address: participant.identity?.user?.id || ''
          },
          status: participant.status ? { response: participant.status.response, time: participant.status.time } : undefined,
          type: 'required'
        })) || [],
        meetingType: 'teamsCall',
        duration: duration,
        participantCount: call.participants?.length || 0,
        joinUrl: call.joinWebUrl,
        meetingId: call.id,
        createdDateTime: call.createdDateTime,
        lastModifiedDateTime: call.lastModifiedDateTime,
        source: 'callRecords',
        callType: call.type,
        callDirection: call.direction
      };
    });
    
    // Process online meetings for additional Teams meeting data
    const processedOnlineMeetings = onlineMeetings.map((meeting: any) => {
      const startTime = meeting.startDateTime;
      const endTime = meeting.endDateTime;
      const duration = startTime && endTime ? 
        Math.round((new Date(endTime).getTime() - new Date(startTime).getTime()) / (1000 * 60)) : 0;
      
      return {
        id: meeting.id,
        subject: meeting.subject || 'Teams Meeting',
        start: {
          dateTime: startTime,
          timeZone: 'UTC'
        },
        end: {
          dateTime: endTime,
          timeZone: 'UTC'
        },
        isOnlineMeeting: true,
        onlineMeeting: {
          joinUrl: meeting.joinWebUrl,
          joinWebUrl: meeting.joinWebUrl
        },
        organizer: meeting.participants?.organizer ? {
          emailAddress: {
            name: meeting.participants.organizer.identity?.user?.displayName || 'Unknown',
            address: meeting.participants.organizer.identity?.user?.id || ''
          }
        } : undefined,
        attendees: meeting.participants?.attendees?.map((attendee: any) => ({
          emailAddress: {
            name: attendee.identity?.user?.displayName || 'Unknown',
            address: attendee.identity?.user?.id || ''
          },
          status: attendee.upn ? { response: 'accepted', time: new Date().toISOString() } : undefined,
          type: 'required'
        })) || [],
        meetingType: 'teamsMeeting',
        duration: duration,
        participantCount: (meeting.participants?.attendees?.length || 0) + (meeting.participants?.organizer ? 1 : 0),
        joinUrl: meeting.joinWebUrl,
        meetingId: meeting.id,
        createdDateTime: meeting.createdDateTime,
        lastModifiedDateTime: meeting.lastModifiedDateTime,
        source: 'onlineMeetings'
      };
    });

    // Combine and deduplicate all Teams calls and meetings
    const allMeetings = [...processedCalls, ...processedOnlineMeetings];
    const uniqueMeetings = allMeetings.filter((meeting, index, self) => 
      index === self.findIndex(m => m.id === meeting.id)
    );
    
    console.log("🔍 [API] Teams call results:", {
      callRecords: processedCalls.length,
      onlineMeetings: processedOnlineMeetings.length,
      uniqueMeetings: uniqueMeetings.length
    });
    
    // Enhance meetings with recordings and transcriptions (limit to avoid rate limits)
    const enhancedMeetings = await Promise.all(
      uniqueMeetings.slice(0, 15).map(async (meeting: any) => {
        try {
          // Try multiple methods to extract meeting ID using proper Graph API approach
          let meetingId = null;
          
          // Method 1: Use onlineMeeting.id directly if available (preferred method)
          if (meeting.onlineMeeting?.id) {
            meetingId = meeting.onlineMeeting.id;
            console.log("🔍 [API] Using onlineMeeting.id directly:", meetingId);
          }
          
          // Method 2: Extract from joinWebUrl by properly decoding the URL-encoded meeting ID
          if (!meetingId && meeting.onlineMeeting?.joinWebUrl) {
            const url = meeting.onlineMeeting.joinWebUrl;
            try {
              // Extract the encoded meeting ID from the URL
              const match = url.match(/\/meetup-join\/([^\/\?]+)/);
              if (match) {
                const encodedMeetingId = match[1];
                // Decode the URL-encoded meeting ID
                meetingId = decodeURIComponent(encodedMeetingId);
                console.log("🔍 [API] Extracted and decoded meeting ID from joinWebUrl:", meetingId, "Encoded:", encodedMeetingId);
              }
            } catch (error) {
              console.log("⚠️ [API] Error decoding meeting ID from joinWebUrl:", error instanceof Error ? error.message : String(error));
            }
          }
          
          // Method 3: Extract from joinUrl if joinWebUrl is not available
          if (!meetingId && meeting.onlineMeeting?.joinUrl) {
            const url = meeting.onlineMeeting.joinUrl;
            try {
              // Extract the encoded meeting ID from the URL
              const match = url.match(/\/meetup-join\/([^\/\?]+)/);
              if (match) {
                const encodedMeetingId = match[1];
                // Decode the URL-encoded meeting ID
                meetingId = decodeURIComponent(encodedMeetingId);
                console.log("🔍 [API] Extracted and decoded meeting ID from joinUrl:", meetingId, "Encoded:", encodedMeetingId);
              }
            } catch (error) {
              console.log("⚠️ [API] Error decoding meeting ID from joinUrl:", error instanceof Error ? error.message : String(error));
            }
          }
          
          // Method 4: Use the meeting's own ID if available (but only for online meetings, not calendar events)
          if (!meetingId && meeting.id && meeting.source === 'onlineMeetings') {
            meetingId = meeting.id;
            console.log("🔍 [API] Using online meeting ID directly:", meetingId);
          }
          
          if (!meetingId) {
            console.log("⚠️ [API] No meeting ID found for:", meeting.subject, {
              hasJoinWebUrl: !!meeting.onlineMeeting?.joinWebUrl,
              hasJoinUrl: !!meeting.onlineMeeting?.joinUrl,
              hasMeetingId: !!meeting.id,
              joinWebUrl: meeting.onlineMeeting?.joinWebUrl,
              joinUrl: meeting.onlineMeeting?.joinUrl,
              meetingId: meeting.id,
              source: meeting.source,
              onlineMeeting: meeting.onlineMeeting
            });
            return {
              ...meeting,
              meetingDetails: null,
              recordings: [],
              transcriptions: [],
              hasRecording: false,
              hasTranscription: false
            };
          }
          
          console.log("🔍 [API] Making Graph API calls for meeting:", meeting.subject, "ID:", meetingId);
          
          // For Teams meetings, we need to use a different approach
          // The meeting IDs from Teams URLs are not directly usable with the Graph API
          // We'll try to get recordings and transcriptions using alternative methods
          
          const [meetingDetailsResponse, recordingsResponse, transcriptionsResponse] = await Promise.all([
            // Meeting details - try to get meeting info
            axios.get(`${GRAPH_ENDPOINT}/me/onlineMeetings?$filter=joinWebUrl eq '${encodeURIComponent(meeting.onlineMeeting?.joinWebUrl || meeting.onlineMeeting?.joinUrl || '')}'`, {
              headers: { Authorization: `Bearer ${session.accessToken}` },
            }).catch((error) => {
              console.log("⚠️ [API] Meeting details call failed:", error.response?.status, error.response?.statusText);
              return { data: { value: [] } };
            }),
            
            // Recordings - try to get recordings using the communications endpoint
            axios.get(`${GRAPH_ENDPOINT}/communications/onlineMeetings`, {
              headers: { Authorization: `Bearer ${session.accessToken}` },
            }).catch((error) => {
              console.log("⚠️ [API] Recordings call failed:", error.response?.status, error.response?.statusText, "Details:", error.response?.data);
              // Try alternative approach - get recordings from user's online meetings
              return axios.get(`${GRAPH_ENDPOINT}/me/onlineMeetings`, {
                headers: { Authorization: `Bearer ${session.accessToken}` },
              }).catch((fallbackError) => {
                console.log("⚠️ [API] Recordings fallback also failed:", fallbackError.response?.status, fallbackError.response?.statusText);
                return { data: { value: [] } };
              });
            }),
            
            // Transcriptions - try to get transcriptions using the communications endpoint
            axios.get(`${GRAPH_ENDPOINT}/communications/onlineMeetings`, {
              headers: { Authorization: `Bearer ${session.accessToken}` },
            }).catch((error) => {
              console.log("⚠️ [API] Transcriptions call failed:", error.response?.status, error.response?.statusText, "Details:", error.response?.data);
              // Try alternative approach - get transcriptions from user's online meetings
              return axios.get(`${GRAPH_ENDPOINT}/me/onlineMeetings`, {
                headers: { Authorization: `Bearer ${session.accessToken}` },
              }).catch((fallbackError) => {
                console.log("⚠️ [API] Transcriptions fallback also failed:", fallbackError.response?.status, fallbackError.response?.statusText);
                return { data: { value: [] } };
              });
            })
          ]);
          
          // Process the responses
          const meetingDetails = meetingDetailsResponse.data?.value?.[0] || null;
          const allRecordings = recordingsResponse.data?.value || [];
          const allTranscriptions = transcriptionsResponse.data?.value || [];
          
          // Find recordings and transcriptions for this specific meeting
          const recordings = allRecordings.filter((recording: any) => {
            return recording.joinWebUrl === meeting.onlineMeeting?.joinWebUrl || 
                   recording.joinWebUrl === meeting.onlineMeeting?.joinUrl;
          });
          
          const transcriptions = allTranscriptions.filter((transcript: any) => {
            return transcript.joinWebUrl === meeting.onlineMeeting?.joinWebUrl || 
                   transcript.joinWebUrl === meeting.onlineMeeting?.joinUrl;
          })
          
          let attendanceReport = null;
          let actualDuration = 0;
          let actualParticipantCount = 0;
          let meetingHappened = false;
          let attendanceRate = 0;
          
          console.log("✅ [API] Meeting processed:", meeting.subject, {
            hasRecordings: recordings.length > 0,
            hasTranscriptions: transcriptions.length > 0,
            recordingsCount: recordings.length,
            transcriptionsCount: transcriptions.length
          });
          
          return {
            ...meeting,
            meetingDetails: meetingDetails,
            recordings,
            transcriptions,
            hasRecording: recordings.length > 0,
            hasTranscription: transcriptions.length > 0,
            attendanceReport,
            actualDuration,
            actualParticipantCount,
            meetingHappened,
            attendanceRate
          };
        } catch (error) {
          console.log("⚠️ [API] Could not fetch details for meeting:", meeting.subject);
          return {
            ...meeting,
            meetingDetails: null,
            recordings: [],
            transcriptions: [],
            hasRecording: false,
            hasTranscription: false,
            attendanceReport: null,
            actualDuration: 0,
            actualParticipantCount: 0,
            meetingHappened: false,
            attendanceRate: 0
          };
        }
      })
    );
    
    console.log("✅ [API] Enhanced comprehensive meetings:", {
      totalEnhanced: enhancedMeetings.length,
      withRecordings: enhancedMeetings.filter(m => m.hasRecording).length,
      withTranscriptions: enhancedMeetings.filter(m => m.hasTranscription).length
    });
    
    return NextResponse.json({ 
      value: enhancedMeetings,
      transcripts: transcripts 
    });
  } catch (error: any) {
    console.error("❌ [API] Error in /api/calls:", {
      message: error?.message,
      status: error?.response?.status,
      statusText: error?.response?.statusText,
      data: error?.response?.data,
      stack: error?.stack
    });
    
    const message = error?.response?.data || error?.message || "Error fetching meeting data.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
