import { Client } from "@microsoft/microsoft-graph-client";
import { AuthenticationProvider } from "@microsoft/microsoft-graph-client";
import axios from "axios";

// Custom authentication provider for application permissions
class ApplicationTokenProvider implements AuthenticationProvider {
  private accessToken: string | null = null;
  private tokenExpiry: number = 0;

  async getAccessToken(): Promise<string> {
    // Check if we have a valid cached token
    if (this.accessToken && Date.now() < this.tokenExpiry) {
      return this.accessToken;
    }

    console.log('[GraphClient] Requesting new application token');
    
    const tokenUrl = `https://login.microsoftonline.com/${process.env.AZURE_TENANT_ID}/oauth2/v2.0/token`;
    
    const params = new URLSearchParams({
      client_id: process.env.AZURE_CLIENT_ID!,
      client_secret: process.env.AZURE_CLIENT_SECRET!,
      scope: 'https://graph.microsoft.com/.default',
      grant_type: 'client_credentials'
    });

    try {
      const response = await axios.post(tokenUrl, params, {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      });

      this.accessToken = response.data.access_token;
      // Set expiry time (subtract 5 minutes for safety)
      this.tokenExpiry = Date.now() + (response.data.expires_in * 1000) - (5 * 60 * 1000);
      
      console.log('[GraphClient] Application token retrieved successfully');
      return this.accessToken!;
    } catch (error) {
      console.error('[GraphClient] Error getting application token:', error);
      throw error;
    }
  }
}

// Custom authentication provider for user permissions
class UserTokenProvider implements AuthenticationProvider {
  constructor(private userToken: string) {}

  async getAccessToken(): Promise<string> {
    return this.userToken;
  }
}

// Create Graph client with application permissions
export function createApplicationGraphClient(): Client {
  const authProvider = new ApplicationTokenProvider();
  return Client.initWithMiddleware({ authProvider });
}

// Create Graph client with user token
export function createUserGraphClient(userToken: string): Client {
  const authProvider = new UserTokenProvider(userToken);
  return Client.initWithMiddleware({ authProvider });
}

// Helper function to get user's transcripts using application permissions
export async function getUserTranscripts(userId: string, startDateTime?: string, endDateTime?: string) {
  const client = createApplicationGraphClient();
  
  console.log('[GraphClient] Getting transcripts for user:', userId);
  
  try {
    // Try alternative approach - get online meetings first, then transcripts
    console.log('[GraphClient] Trying to get online meetings first...');
    
    // First, try to get the user's online meetings
    const onlineMeetings = await client
      .api(`/users/${userId}/onlineMeetings`)
      .get();
    
    console.log('[GraphClient] Online meetings retrieved:', onlineMeetings?.value?.length || 0);
    
    // If we have meetings, try to get transcripts for each meeting
    if (onlineMeetings?.value?.length > 0) {
      const transcripts = [];
      
      for (const meeting of onlineMeetings.value.slice(0, 5)) { // Limit to first 5 meetings
        try {
          console.log('[GraphClient] Getting transcripts for meeting:', meeting.id);
          
          const meetingTranscripts = await client
            .api(`/communications/onlineMeetings/${meeting.id}/transcripts`)
            .get();
          
          if (meetingTranscripts?.value?.length > 0) {
            transcripts.push(...meetingTranscripts.value);
          }
        } catch (meetingError) {
          console.log('[GraphClient] Could not get transcripts for meeting:', meeting.id, meetingError);
        }
      }
      
      console.log('[GraphClient] Total transcripts found:', transcripts.length);
      return { value: transcripts };
    }
    
    // Fallback: try the getAllTranscripts endpoint
    console.log('[GraphClient] Trying getAllTranscripts endpoint...');
    const transcripts = await client
      .api(`/users/${userId}/onlineMeetings/getAllTranscripts(meetingOrganizerUserId='${userId}')`)
      .get();
    
    console.log('[GraphClient] Transcripts retrieved successfully');
    return transcripts;
  } catch (error) {
    console.error('[GraphClient] Error getting transcripts:', error);
    
    // Return empty result instead of throwing error
    console.log('[GraphClient] Returning empty transcripts result');
    return { value: [] };
  }
}

// Helper function to get user's online meetings
export async function getUserOnlineMeetings(userId: string) {
  const client = createApplicationGraphClient();
  
  try {
    const meetings = await client
      .api(`/users/${userId}/onlineMeetings`)
      .get();
    
    console.log('[GraphClient] Online meetings retrieved successfully');
    return meetings;
  } catch (error) {
    console.error('[GraphClient] Error getting online meetings:', error);
    throw error;
  }
}

// Helper function to get user's calendar events
export async function getUserCalendarEvents(userId: string, startDateTime?: string, endDateTime?: string) {
  const client = createApplicationGraphClient();
  
  const endDate = endDateTime || new Date().toISOString();
  const startDate = startDateTime || new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString();
  
  try {
    const events = await client
      .api(`/users/${userId}/calendar/events`)
      .filter(`start/dateTime ge '${startDate}' and end/dateTime le '${endDate}'`)
      .get();
    
    console.log('[GraphClient] Calendar events retrieved successfully');
    return events;
  } catch (error) {
    console.error('[GraphClient] Error getting calendar events:', error);
    throw error;
  }
}
