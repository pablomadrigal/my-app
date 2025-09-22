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
      
      // Online meetings with additional fields
      axios.get(`${GRAPH_ENDPOINT}/me/onlineMeetings?$top=50&$orderby=startDateTime desc&$select=id,subject,startDateTime,endDateTime,joinWebUrl,participants,meetingType,createdDateTime,lastModifiedDateTime`, {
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
          
          const [meetingDetailsResponse, recordingsResponse, transcriptionsResponse, attendanceResponse] = await Promise.all([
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
            }),
            
            // Attendance report - try to get attendance reports
            axios.get(`${GRAPH_ENDPOINT}/me/onlineMeetings`, {
              headers: { Authorization: `Bearer ${session.accessToken}` },
            }).catch((error) => {
              console.log("⚠️ [API] Attendance report call failed:", error.response?.status, error.response?.statusText, "Details:", error.response?.data);
              return { data: { value: [] } };
            })
          ]);
          
          // Process the responses
          const meetingDetails = meetingDetailsResponse.data?.value?.[0] || null;
          const allRecordings = recordingsResponse.data?.value || [];
          const allTranscriptions = transcriptionsResponse.data?.value || [];
          const allAttendanceReports = attendanceResponse.data?.value || [];
          
          // Find recordings and transcriptions for this specific meeting
          const recordings = allRecordings.filter((recording: any) => {
            return recording.joinWebUrl === meeting.onlineMeeting?.joinWebUrl || 
                   recording.joinWebUrl === meeting.onlineMeeting?.joinUrl;
          });
          
          const transcriptions = allTranscriptions.filter((transcript: any) => {
            return transcript.joinWebUrl === meeting.onlineMeeting?.joinWebUrl || 
                   transcript.joinWebUrl === meeting.onlineMeeting?.joinUrl;
          });
          
          // Find attendance report for this meeting
          const attendanceData = allAttendanceReports.find((report: any) => {
            return report.joinWebUrl === meeting.onlineMeeting?.joinWebUrl || 
                   report.joinWebUrl === meeting.onlineMeeting?.joinUrl;
          });
          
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
          }
          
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
    
    return NextResponse.json({ value: enhancedMeetings });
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
