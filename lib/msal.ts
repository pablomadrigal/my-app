import { ConfidentialClientApplication, LogLevel, Configuration } from "@azure/msal-node";

const tenantId = process.env.AZURE_TENANT_ID ?? "";
const clientId = process.env.AZURE_CLIENT_ID ?? "";
const clientSecret = process.env.AZURE_CLIENT_SECRET ?? "";

export const GRAPH_ENDPOINT = "https://graph.microsoft.com/v1.0";
export const SCOPES = [
  "https://graph.microsoft.com/User.Read",
  "https://graph.microsoft.com/Calendars.Read",
  "https://graph.microsoft.com/OnlineMeetings.Read",
  "https://graph.microsoft.com/OnlineMeetings.ReadWrite",
  "https://graph.microsoft.com/Team.ReadBasic.All",
  "https://graph.microsoft.com/Channel.ReadBasic.All",
  // Admin consent required permissions:
  "https://graph.microsoft.com/OnlineMeetingTranscript.Read.All",
  "https://graph.microsoft.com/OnlineMeetingRecording.Read.All",
  // Note: OnlineMeetingAttendanceReport.Read.All scope doesn't exist in Microsoft Graph
];

export const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL || process.env.BASE_URL || "http://localhost:5173";
export const REDIRECT_URI = `${BASE_URL}/api/auth/callback`;

const msalConfig: Configuration = {
  auth: {
    clientId,
    authority: `https://login.microsoftonline.com/${tenantId}`,
    clientSecret,
  },
  system: {
    loggerOptions: {
      loggerCallback(level, message) {
        if (process.env.NODE_ENV !== "production") {
          // eslint-disable-next-line no-console
          console.log(message);
        }
      },
      piiLoggingEnabled: false,
      logLevel: LogLevel.Info,
    },
  },
};

let singletonClient: ConfidentialClientApplication | null = null;

export function getMsalClient(): ConfidentialClientApplication {
  if (!singletonClient) {
    singletonClient = new ConfidentialClientApplication(msalConfig);
  }
  return singletonClient;
}

// Function to clear the cached client (useful for development)
export function clearMsalClient(): void {
  singletonClient = null;
}


