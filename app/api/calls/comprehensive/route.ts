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
    
    // Get data from multiple sources with enhanced metadata
    const [calendarResponse, onlineMeetingsResponse, joinedTeamsResponse] = await Promise.all([
      // Calendar events with additional fields
      axios.get(`${GRAPH_ENDPOINT}/me/events?$top=50&$orderby=start/dateTime desc&$select=id,subject,start,end,isOnlineMeeting,onlineMeeting,body,location,attendees,organizer,createdDateTime,lastModifiedDateTime,isCancelled,isAllDay,recurrence,sensitivity,importance,showAs,responseStatus`, {
        headers: { Authorization: `Bearer ${session.accessToken}` },
      }),
      
      // Online meetings with additional fields - simplified query
      axios.get(`${GRAPH_ENDPOINT}/me/onlineMeetings?$top=50&$select=id,subject,startDateTime,endDateTime,joinWebUrl`, {
        headers: { Authorization: `Bearer ${session.accessToken}` },
      }).catch(error => {
        console.log("⚠️ [API] Could not fetch online meetings:", error.message);
        return { data: { value: [] } };
      }),
      
      // Joined teams (for channel meetings)
      axios.get(`${GRAPH_ENDPOINT}/me/joinedTeams`, {
        headers: { Authorization: `Bearer ${session.accessToken}` },
      }).catch(error => {
        console.log("⚠️ [API] Could not fetch joined teams:", error.message);
        return { data: { value: [] } };
      })
    ]);
    
    console.log("🌐 [API] Comprehensive Graph API calls completed:", {
      calendarEvents: calendarResponse.data?.value?.length || 0,
      onlineMeetings: onlineMeetingsResponse.data?.value?.length || 0,
      joinedTeams: joinedTeamsResponse.data?.value?.length || 0
    });
    
    // Process calendar events with enhanced metadata
    const calendarEvents = calendarResponse.data?.value || [];
    const calendarTeamsMeetings = calendarEvents.filter((event: any) => {
      return event.isOnlineMeeting === true || 
             event.onlineMeeting?.joinUrl || 
             event.location?.displayName?.toLowerCase().includes('teams') ||
             event.location?.displayName?.toLowerCase().includes('microsoft teams');
    }).map((event: any) => {
      const startTime = event.start?.dateTime;
      const endTime = event.end?.dateTime;
      const duration = startTime && endTime ? 
        Math.round((new Date(endTime).getTime() - new Date(startTime).getTime()) / (1000 * 60)) : 0;
      
      return {
        ...event,
        // Enhanced metadata
        meetingType: event.recurrence ? 'recurring' : 'scheduled',
        duration: duration,
        participantCount: event.attendees?.length || 0,
        joinUrl: event.onlineMeeting?.joinUrl,
        meetingId: event.id,
        source: 'calendar'
      };
    });
    
    // Process online meetings with enhanced metadata
    const onlineMeetings = onlineMeetingsResponse.data?.value || [];
    const convertedOnlineMeetings = onlineMeetings.map((meeting: any) => {
      const startTime = meeting.startDateTime;
      const endTime = meeting.endDateTime;
      const duration = startTime && endTime ? 
        Math.round((new Date(endTime).getTime() - new Date(startTime).getTime()) / (1000 * 60)) : 0;
      
      return {
        id: meeting.id,
        subject: meeting.subject || 'Teams Meeting',
        start: {
          dateTime: startTime,
          timeZone: startTime ? 'UTC' : 'UTC'
        },
        end: {
          dateTime: endTime,
          timeZone: endTime ? 'UTC' : 'UTC'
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
        // Enhanced metadata
        meetingType: meeting.meetingType || 'scheduled',
        duration: duration,
        participantCount: (meeting.participants?.attendees?.length || 0) + (meeting.participants?.organizer ? 1 : 0),
        joinUrl: meeting.joinWebUrl,
        meetingId: meeting.id,
        createdDateTime: meeting.createdDateTime,
        lastModifiedDateTime: meeting.lastModifiedDateTime,
        source: 'onlineMeetings'
      };
    });
    
    // Process joined teams for channel meetings
    const joinedTeams = joinedTeamsResponse.data?.value || [];
    const channelMeetings = [];
    
    // For each team, try to get channel meetings
    for (const team of joinedTeams.slice(0, 5)) { // Limit to first 5 teams to avoid rate limits
      try {
        const channelsResponse = await axios.get(
          `${GRAPH_ENDPOINT}/teams/${team.id}/channels`,
          { headers: { Authorization: `Bearer ${session.accessToken}` } }
        );
        
        const channels = channelsResponse.data?.value || [];
        
        // For each channel, try to get meetings
        for (const channel of channels.slice(0, 3)) { // Limit to first 3 channels per team
          try {
            const channelMeetingsResponse = await axios.get(
              `${GRAPH_ENDPOINT}/teams/${team.id}/channels/${channel.id}/meetings`,
              { headers: { Authorization: `Bearer ${session.accessToken}` } }
            );
            
            const meetings = channelMeetingsResponse.data?.value || [];
            channelMeetings.push(...meetings.map((meeting: any) => {
              const startTime = meeting.startDateTime;
              const endTime = meeting.endDateTime;
              const duration = startTime && endTime ? 
                Math.round((new Date(endTime).getTime() - new Date(startTime).getTime()) / (1000 * 60)) : 0;
              
              return {
                id: meeting.id,
                subject: meeting.subject || `${team.displayName} - ${channel.displayName}`,
                start: {
                  dateTime: startTime,
                  timeZone: startTime ? 'UTC' : 'UTC'
                },
                end: {
                  dateTime: endTime,
                  timeZone: endTime ? 'UTC' : 'UTC'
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
                // Enhanced metadata
                meetingType: 'channel',
                duration: duration,
                participantCount: (meeting.participants?.attendees?.length || 0) + (meeting.participants?.organizer ? 1 : 0),
                joinUrl: meeting.joinWebUrl,
                meetingId: meeting.id,
                createdDateTime: meeting.createdDateTime,
                lastModifiedDateTime: meeting.lastModifiedDateTime,
                source: 'channelMeetings',
                teamName: team.displayName,
                channelName: channel.displayName
              };
            }));
          } catch (channelError) {
            console.log("⚠️ [API] Could not fetch meetings for channel:", channel.displayName);
          }
        }
      } catch (teamError) {
        console.log("⚠️ [API] Could not fetch channels for team:", team.displayName);
      }
    }
    
    // Combine and deduplicate all meetings
    const allMeetings = [...calendarTeamsMeetings, ...convertedOnlineMeetings, ...channelMeetings];
    const uniqueMeetings = allMeetings.filter((meeting, index, self) => 
      index === self.findIndex(m => m.id === meeting.id)
    );
    
    console.log("🔍 [API] Comprehensive results:", {
      calendarTeamsMeetings: calendarTeamsMeetings.length,
      convertedOnlineMeetings: convertedOnlineMeetings.length,
      channelMeetings: channelMeetings.length,
      uniqueMeetings: uniqueMeetings.length
    });
    
    // Enhance meetings with recordings and transcriptions (limit to avoid rate limits)
    const enhancedMeetings = await Promise.all(
      uniqueMeetings.slice(0, 15).map(async (meeting: any) => {
        try {
          // Extract meeting ID from join URL for proper API calls
          const joinUrl = meeting.onlineMeeting?.joinWebUrl || meeting.onlineMeeting?.joinUrl;
          let extractedMeetingId = null;
          
          if (joinUrl) {
            // Extract meeting ID from Teams join URL (format: 19:meeting_...@thread.v2)
            const meetingIdMatch = joinUrl.match(/meeting_([^@]+)/);
            if (meetingIdMatch) {
              extractedMeetingId = meetingIdMatch[1];
              console.log("🔍 [API] Extracted and decoded meeting ID from joinUrl:", extractedMeetingId, "Encoded:", encodeURIComponent(extractedMeetingId));
            }
          }
          
          console.log("🔍 [API] Making Graph API calls for meeting:", meeting.subject, "ID:", extractedMeetingId);
          
          if (!extractedMeetingId) {
            console.log("⚠️ [API] No meeting ID found for:", meeting.subject, {
              hasJoinWebUrl: !!meeting.onlineMeeting?.joinWebUrl,
              hasJoinUrl: !!meeting.onlineMeeting?.joinUrl,
              hasMeetingId: !!meeting.id,
              joinWebUrl: meeting.onlineMeeting?.joinWebUrl,
              joinUrl: meeting.onlineMeeting?.joinUrl,
              meetingId: meeting.id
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
          
          // Try to get meeting details and related data with admin permissions
          const [meetingDetailsResponse, recordingsResponse, transcriptionsResponse, attendanceResponse] = await Promise.all([
            // Meeting details - try to get meeting info
            extractedMeetingId ? 
              axios.get(`${GRAPH_ENDPOINT}/communications/onlineMeetings/${encodeURIComponent(extractedMeetingId)}`, {
                headers: { Authorization: `Bearer ${session.accessToken}` },
              }).catch((error) => {
                console.log("⚠️ [API] Meeting details call failed:", error.response?.status, error.response?.statusText);
                return { data: null };
              }) :
              Promise.resolve({ data: null }),
            
            // Recordings - try to get recordings using the communications endpoint
            extractedMeetingId ?
              axios.get(`${GRAPH_ENDPOINT}/communications/onlineMeetings/${encodeURIComponent(extractedMeetingId)}/recordings`, {
                headers: { Authorization: `Bearer ${session.accessToken}` },
              }).catch((error) => {
                console.log("⚠️ [API] Recordings call failed:", error.response?.status, error.response?.statusText, "Details:", error.response?.data);
                // Try alternative approach without $expand
                return axios.get(`${GRAPH_ENDPOINT}/communications/onlineMeetings/${encodeURIComponent(extractedMeetingId)}/recordings?$select=id,contentDownloadUrl,createdDateTime,meetingId`, {
                  headers: { Authorization: `Bearer ${session.accessToken}` },
                }).catch((fallbackError) => {
                  console.log("⚠️ [API] Recordings fallback also failed:", fallbackError.response?.status, fallbackError.response?.statusText);
                  return { data: { value: [] } };
                });
              }) :
              Promise.resolve({ data: { value: [] } }),
            
            // Transcriptions - try to get transcriptions using the communications endpoint
            extractedMeetingId ?
              axios.get(`${GRAPH_ENDPOINT}/communications/onlineMeetings/${encodeURIComponent(extractedMeetingId)}/transcripts`, {
                headers: { Authorization: `Bearer ${session.accessToken}` },
              }).catch((error) => {
                console.log("⚠️ [API] Transcriptions call failed:", error.response?.status, error.response?.statusText, "Details:", error.response?.data);
                // Try alternative approach without $expand
                return axios.get(`${GRAPH_ENDPOINT}/communications/onlineMeetings/${encodeURIComponent(extractedMeetingId)}/transcripts?$select=id,contentDownloadUrl,createdDateTime,meetingId`, {
                  headers: { Authorization: `Bearer ${session.accessToken}` },
                }).catch((fallbackError) => {
                  console.log("⚠️ [API] Transcriptions fallback also failed:", fallbackError.response?.status, fallbackError.response?.statusText);
                  return { data: { value: [] } };
                });
              }) :
              Promise.resolve({ data: { value: [] } }),
            
            // Attendance report - use the correct endpoint with proper filtering
            extractedMeetingId ?
              axios.get(`${GRAPH_ENDPOINT}/communications/onlineMeetings/${encodeURIComponent(extractedMeetingId)}/attendanceReports`, {
                headers: { Authorization: `Bearer ${session.accessToken}` },
              }).catch((error) => {
                console.log("⚠️ [API] Attendance report call failed:", error.response?.status, error.response?.statusText, "Details:", error.response?.data);
                // Try alternative approach without $expand
                return axios.get(`${GRAPH_ENDPOINT}/communications/onlineMeetings/${encodeURIComponent(extractedMeetingId)}/attendanceReports?$select=id,totalParticipantCount,meetingStartDateTime,meetingEndDateTime`, {
                  headers: { Authorization: `Bearer ${session.accessToken}` },
                }).catch((fallbackError) => {
                  console.log("⚠️ [API] Attendance report fallback also failed:", fallbackError.response?.status, fallbackError.response?.statusText);
                  return { data: { value: [] } };
                });
              }) :
              Promise.resolve({ data: { value: [] } })
          ]);
          
          // Process the responses
          const meetingDetails = meetingDetailsResponse.data || null;
          const recordings = recordingsResponse.data?.value || recordingsResponse.data || [];
          const transcriptions = transcriptionsResponse.data?.value || transcriptionsResponse.data || [];
          const attendanceReports = attendanceResponse.data?.value || attendanceResponse.data || [];
          
          // Find attendance report for this meeting (should be direct match since we're querying by meeting ID)
          const attendanceData = Array.isArray(attendanceReports) ? attendanceReports[0] : attendanceReports;
          
          let attendanceReport = null;
          let actualDuration = 0;
          let actualParticipantCount = 0;
          let meetingHappened = false;
          let attendanceRate = 0;
          
          if (attendanceData) {
            attendanceReport = attendanceData;
            actualParticipantCount = attendanceData.totalParticipantCount || 0;
            meetingHappened = actualParticipantCount > 0;
            
            // Calculate actual duration
            if (attendanceData.meetingStartDateTime && attendanceData.meetingEndDateTime) {
              const startTime = new Date(attendanceData.meetingStartDateTime);
              const endTime = new Date(attendanceData.meetingEndDateTime);
              actualDuration = Math.round((endTime.getTime() - startTime.getTime()) / (1000 * 60));
            }
            
            // Calculate attendance rate
            const invitedCount = meeting.attendees?.length || 0;
            if (invitedCount > 0) {
              attendanceRate = (actualParticipantCount / invitedCount) * 100;
            }
          } else {
            // Fallback values if no attendance data is available
            attendanceReport = null;
            actualParticipantCount = meeting.attendees?.length || 0;
            meetingHappened = actualParticipantCount > 0;
            actualDuration = meeting.duration || 0;
            attendanceRate = 100; // Assume 100% attendance for invited participants
          }
          
          console.log("✅ [API] Meeting processed:", meeting.subject, {
            hasRecordings: recordings.length > 0,
            hasTranscriptions: transcriptions.length > 0,
            recordingsCount: recordings.length,
            transcriptionsCount: transcriptions.length,
            hasAttendanceReport: !!attendanceData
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
    
    return NextResponse.json({ value: enhancedMeetings });
  } catch (error: any) {
    console.error("❌ [API] Error in /api/calls/comprehensive:", {
      message: error?.message,
      status: error?.response?.status,
      statusText: error?.response?.statusText,
      data: error?.response?.data,
      stack: error?.stack
    });
    
    const message = error?.response?.data || error?.message || "Error fetching comprehensive meeting data.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
