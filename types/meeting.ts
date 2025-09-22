// Microsoft Graph API Meeting Interfaces
// Based on the response from /api/calls route

export interface EmailAddress {
  name: string;
  address: string;
}

export interface AttendeeStatus {
  response: 'none' | 'tentativelyAccepted' | 'accepted' | 'declined' | 'organizer' | 'notResponded';
  time: string;
}

export interface Attendee {
  type: 'required' | 'optional' | 'resource';
  status: AttendeeStatus;
  emailAddress: EmailAddress;
}

export interface Organizer {
  emailAddress: EmailAddress;
}

export interface ResponseStatus {
  response: 'none' | 'tentativelyAccepted' | 'accepted' | 'declined' | 'organizer' | 'notResponded';
  time: string;
}

export interface DateTimeTimeZone {
  dateTime: string;
  timeZone: string;
}

export interface Body {
  contentType: 'text' | 'html';
  content: string;
}

export interface Location {
  displayName: string;
  locationType: 'default' | 'conferenceRoom' | 'homeAddress' | 'businessAddress' | 'geoCoordinates' | 'streetAddress' | 'hotel' | 'restaurant' | 'localBusiness' | 'postalAddress';
  uniqueId?: string;
  uniqueIdType?: 'unknown' | 'locationStore' | 'directory' | 'private' | 'bing';
  address?: {
    street?: string;
    city?: string;
    state?: string;
    countryOrRegion?: string;
    postalCode?: string;
  };
  coordinates?: {
    latitude?: number;
    longitude?: number;
  };
}

export interface OnlineMeeting {
  joinUrl: string;
  conferenceId?: string;
  tollFreeNumbers?: string[];
  tollNumber?: string;
}

export interface TeamworkUserIdentity {
  '@odata.type': '#microsoft.graph.teamworkUserIdentity';
  id: string;
  displayName?: string;
  userIdentityType: 'aadUser' | 'onPremiseAadUser' | 'anonymousGuest' | 'federatedUser' | 'personalMicrosoftAccountUser' | 'skypeUser' | 'phoneUser' | 'unknownFutureValue';
  tenantId: string;
}

export interface TeamworkApplicationIdentity {
  '@odata.type': '#microsoft.graph.teamworkApplicationIdentity';
  applicationId: string;
  displayName?: string;
}

export interface TeamworkDeviceIdentity {
  '@odata.type': '#microsoft.graph.teamworkDeviceIdentity';
  deviceId: string;
  displayName?: string;
}

export interface MeetingOrganizer {
  application?: TeamworkApplicationIdentity;
  device?: TeamworkDeviceIdentity;
  user?: TeamworkUserIdentity;
}

export interface AttendanceReport {
  id: string;
  totalParticipantCount: number;
  meetingStartDateTime: string;
  meetingEndDateTime: string;
  externalEventInformation?: any[];
}

export interface Transcript {
  id: string;
  meetingId: string;
  callId: string;
  contentCorrelationId: string;
  transcriptContentUrl: string;
  createdDateTime: string;
  endDateTime: string;
  meetingOrganizer: MeetingOrganizer;
}

export interface Recording {
  id: string;
  meetingId: string;
  callId: string;
  contentCorrelationId: string;
  createdDateTime: string;
  endDateTime: string;
  recordingContentUrl: string;
  meetingOrganizer: MeetingOrganizer;
}

export interface OnlineMeetingEvent {
  '@odata.etag': string;
  id: string;
  createdDateTime: string;
  lastModifiedDateTime: string;
  changeKey: string;
  categories: string[];
  transactionId: string;
  originalStartTimeZone: string;
  originalEndTimeZone: string;
  iCalUId: string;
  uid: string;
  reminderMinutesBeforeStart: number;
  isReminderOn: boolean;
  hasAttachments: boolean;
  subject: string;
  bodyPreview: string;
  importance: 'low' | 'normal' | 'high';
  sensitivity: 'normal' | 'personal' | 'private' | 'confidential';
  isAllDay: boolean;
  isCancelled: boolean;
  isOrganizer: boolean;
  responseRequested: boolean;
  seriesMasterId: string | null;
  showAs: 'free' | 'tentative' | 'busy' | 'oof' | 'workingElsewhere' | 'unknown';
  type: 'singleInstance' | 'occurrence' | 'exception' | 'seriesMaster';
  webLink: string;
  onlineMeetingUrl: string | null;
  isOnlineMeeting: boolean;
  onlineMeetingProvider: 'unknown' | 'skypeForBusiness' | 'skypeForConsumer' | 'teamsForBusiness' | 'teamsForConsumer';
  allowNewTimeProposals: boolean;
  occurrenceId: string | null;
  isDraft: boolean;
  hideAttendees: boolean;
  responseStatus: ResponseStatus;
  body: Body;
  start: DateTimeTimeZone;
  end: DateTimeTimeZone;
  location: Location;
  locations: Location[];
  recurrence: any | null;
  attendees: Attendee[];
  organizer: Organizer;
  onlineMeeting: OnlineMeeting;
  'calendar@odata.associationLink': string;
  'calendar@odata.navigationLink': string;
  
  // Enhanced fields added by our API
  onlineMeetingId: string;
  attendanceReports: AttendanceReport[];
  transcripts: Transcript[];
  recordings: Recording[];
  hasAttendanceReports: boolean;
  hasTranscripts: boolean;
  hasRecordings: boolean;
  onlineMeetingNotFound?: boolean;
  error?: string;
}

// API Response type
export type MeetingApiResponse = OnlineMeetingEvent[];
