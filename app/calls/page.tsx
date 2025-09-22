'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import Header from '../../components/ui/header';
import { Card, CardContent, CardHeader } from '../../components/ui/card';
import Loading from '../../components/ui/loading';
import { extractMeetingDescription } from '../../lib/meeting-parser';
import { OnlineMeetingEvent, MeetingApiResponse } from '../../types/meeting';

// Using types from meeting.ts instead of local interfaces


export default function CallsPage() {
  const [events, setEvents] = useState<OnlineMeetingEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedCards, setExpandedCards] = useState<Set<string>>(new Set());

  useEffect(() => {
    fetchCalls();
  }, []);

  const fetchCalls = async () => {
    try {
      console.log("🔍 [Frontend] Starting fetchCalls");
      setLoading(true);
      
      const endpoint = '/api/calls';
      console.log("📡 [Frontend] Making request to", endpoint);
      const response = await fetch(endpoint);
      
      console.log("📊 [Frontend] Response received:", {
        status: response.status,
        statusText: response.statusText,
        ok: response.ok,
        headers: Object.fromEntries(response.headers.entries())
      });
      
      if (response.status === 401) {
        console.log("❌ [Frontend] 401 Unauthorized - redirecting to home");
        // Redirect to home page to show login view
        window.location.href = '/';
        return;
      }
      
      if (!response.ok) {
        console.error("❌ [Frontend] Response not ok:", response.status, response.statusText);
        throw new Error(`Failed to fetch calls: ${response.status} ${response.statusText}`);
      }
      
      const data: MeetingApiResponse = await response.json();
      console.log("✅ [Frontend] Data received:", {
        isArray: Array.isArray(data),
        dataLength: data?.length || 0,
        dataKeys: data && typeof data === 'object' ? Object.keys(data) : 'not an object'
      });
      
      setEvents(data || []);
    } catch (err) {
      console.error("❌ [Frontend] Error in fetchCalls:", err);
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  const formatDateTime = (dateTime: string) => {
    return new Date(dateTime).toLocaleString();
  };

  const calculateDuration = (startTime: string, endTime: string) => {
    const start = new Date(startTime);
    const end = new Date(endTime);
    const diffMs = end.getTime() - start.getTime();
    const diffMinutes = Math.round(diffMs / (1000 * 60));
    return diffMinutes;
  };

  const formatDuration = (minutes: number) => {
    if (minutes < 60) {
      return `${minutes} min`;
    }
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;
    return remainingMinutes > 0 ? `${hours}h ${remainingMinutes}m` : `${hours}h`;
  };

  const formatParticipantList = (attendees: any[]) => {
    if (!attendees || attendees.length === 0) return 'No participants';
    if (attendees.length <= 3) {
      return attendees.map(a => a.emailAddress?.name || 'Unknown').join(', ');
    }
    const firstThree = attendees.slice(0, 3).map(a => a.emailAddress?.name || 'Unknown');
    return `${firstThree.join(', ')} and ${attendees.length - 3} more`;
  };


  const getMeetingStatus = (event: OnlineMeetingEvent) => {
    // Check if meeting is in the future
    const now = new Date();
    const meetingStart = new Date(event.start.dateTime);
    const isFuture = meetingStart > now;
    
    if (event.isCancelled) return { status: 'cancelled', color: 'red', icon: '❌' };
    if (isFuture) return { status: 'scheduled', color: 'blue', icon: '📅' };
    if (!event.attendanceReports || event.attendanceReports.length === 0) return { status: 'cancelled', color: 'red', icon: '❌' };
    return { status: 'happened', color: 'green', icon: '✅' };
  };

  const formatAttendanceRate = (rate?: number) => {
    if (!rate) return 'N/A';
    return `${Math.round(rate)}%`;
  };

  const getDurationComparison = (scheduledDuration: number, actualDuration?: number) => {
    if (!actualDuration) return null;
    const diff = actualDuration - scheduledDuration;
    const diffPercent = Math.round((diff / scheduledDuration) * 100);
    return {
      actual: actualDuration,
      scheduled: scheduledDuration,
      difference: diff,
      differencePercent: diffPercent,
      isShorter: diff < 0,
      isLonger: diff > 0
    };
  };

  const downloadFile = async (item: any, event: any, type: 'recording' | 'transcript') => {
    try {
      console.log(`📁 [Frontend] Downloading ${type}:`, item);
      console.log("📁 [Frontend] Event data:", {
        subject: event.subject,
        hasSubject: !!event.subject,
        subjectType: typeof event.subject
      });
      
      // Determine the content URL based on type
      const contentUrl = type === 'recording' ? item.recordingContentUrl : item.transcriptContentUrl;
      
      const requestBody = {
        url: contentUrl,
        contentType: type,
        meetingSubject: event.subject
      };
      
      console.log("📤 [Frontend] Sending request body:", requestBody);
      
      // Call our API route to download the file
      const response = await fetch('/api/download', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody)
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || `Failed to download ${type}`);
      }

      // Get the blob from the response
      const blob = await response.blob();
      
      // Try to get filename from Content-Disposition header
      const contentDisposition = response.headers.get('Content-Disposition');
      let filename = `${type}-${item.id || Date.now()}.${type === 'recording' ? 'mp4' : 'vtt'}`;
      
      if (contentDisposition) {
        const filenameMatch = contentDisposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/);
        if (filenameMatch && filenameMatch[1]) {
          filename = filenameMatch[1].replace(/['"]/g, '');
        }
      }
      
      console.log("📥 [Frontend] Using filename:", filename);
      
      // Create a download link for the blob
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      
      // Clean up the object URL
      window.URL.revokeObjectURL(url);
      
      console.log(`✅ [Frontend] ${type} download completed`);
    } catch (error) {
      console.error(`❌ [Frontend] Error downloading ${type}:`, error);
      const errorMessage = type === 'recording' 
        ? "Error al descargar la grabación. Por favor, inténtalo de nuevo."
        : "Error al descargar la transcripción. Por favor, inténtalo de nuevo.";
      alert(errorMessage);
    }
  };

  const toggleCardExpansion = (eventId: string) => {
    setExpandedCards(prev => {
      const newSet = new Set(prev);
      if (newSet.has(eventId)) {
        newSet.delete(eventId);
      } else {
        newSet.add(eventId);
      }
      return newSet;
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <Header 
          title="My Teams Meetings" 
          description="Loading your meeting history..."
        />
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <Card>
            <CardContent>
              <Loading message="Loading meetings..." size="lg" />
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-background">
        <Header 
          title="My Teams Meetings" 
          description="Error loading your meeting history"
        />
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <Card>
            <CardContent>
              <div className="bg-red-50 border border-red-200 rounded-lg p-6">
                <div className="flex items-center mb-4">
                  <svg className="w-6 h-6 text-red-600 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <h3 className="text-lg font-semibold text-red-800">Error Loading Meetings</h3>
                </div>
                <p className="text-red-700 mb-4">{error}</p>
                <button 
                  onClick={() => fetchCalls()}
                  className="btn btn-primary"
                >
                  Try Again
                </button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Header 
        title="My Teams Meetings"
        description="Teams meetings with recordings and transcriptions"
      >
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => fetchCalls()}
            disabled={loading}
            className="btn btn-primary btn-sm"
          >
            {loading ? 'Loading...' : 'Refresh Meetings'}
          </button>
          <Link 
            href="/" 
            className="btn btn-outline btn-sm"
          >
            Back to Home
          </Link>
        </div>
      </Header>
      
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {events.length === 0 ? (
          <Card>
            <CardContent>
              <div className="text-center py-12">
                <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mx-auto mb-4">
                  <svg className="w-8 h-8 text-muted-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                  </svg>
                </div>
                <h3 className="text-lg font-semibold text-foreground mb-2">No Teams meetings found</h3>
                <p className="text-muted-foreground">Try adjusting your search criteria or check back later.</p>
              </div>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-6">
            {events.map((event) => {
              const isExpanded = expandedCards.has(event.id);
              return (
                <Card key={event.id} hover>
                  <CardHeader>
                    <div 
                      className="flex items-center justify-between cursor-pointer hover:bg-muted/50 transition-colors p-2 -m-2 rounded"
                      onClick={() => toggleCardExpansion(event.id)}
                    >
                      <div className="flex items-center gap-3">
                        <h3 className="text-xl font-semibold text-foreground">{event.subject}</h3>
                        {(() => {
                          const status = getMeetingStatus(event);
                          return (
                             <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                               status.color === 'red' ? 'bg-red-100 text-red-800' :
                               status.color === 'green' ? 'bg-green-100 text-green-800' :
                               'bg-blue-100 text-blue-800'
                             }`}>
                               <span className="mr-1">{status.icon}</span>
                               {status.status === 'cancelled' ? 'Cancelled' :
                                status.status === 'scheduled' ? 'Scheduled' :
                                'Happened'}
                             </span>
                          );
                        })()}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="badge bg-blue-100 text-blue-800">
                          Teams Meeting
                        </span>
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                          <span>{formatDateTime(event.start.dateTime)}</span>
                          <span>•</span>
                          <span>{formatDuration(calculateDuration(event.start.dateTime, event.end.dateTime))}</span>
                          <span>•</span>
                          <span>{event.attendees?.length || 0} participants</span>
                        </div>
                        <svg 
                          className={`w-5 h-5 text-muted-foreground transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                          fill="none" 
                          stroke="currentColor" 
                          viewBox="0 0 24 24"
                        >
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                        </svg>
                      </div>
                    </div>
                  </CardHeader>
                   {isExpanded && (
                     <CardContent>
                       {(() => {
                         const status = getMeetingStatus(event);
                         
                         if (status.status === 'scheduled') {
                           // Show scheduled meeting information
                           return (
                             <div>
                               <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-sm text-muted-foreground mb-6">
                                 <div>
                                   <span className="font-medium text-foreground">Start:</span> {formatDateTime(event.start.dateTime)}
                                 </div>
                                 <div>
                                   <span className="font-medium text-foreground">End:</span> {formatDateTime(event.end.dateTime)}
                                 </div>
                                 <div>
                                   <span className="font-medium text-foreground">Duration:</span> {formatDuration(calculateDuration(event.start.dateTime, event.end.dateTime))}
                                 </div>
                                 {event.organizer && (
                                   <div>
                                     <span className="font-medium text-foreground">Organizer:</span> {event.organizer.emailAddress.name}
                                   </div>
                                 )}
                                 <div>
                                   <span className="font-medium text-foreground">Invited:</span> {event.attendees?.length || 0} participants
                                 </div>
                                 <div>
                                   <span className="font-medium text-foreground">Type:</span> Teams Meeting
                                 </div>
                                 {event.location?.displayName && (
                                   <div>
                                     <span className="font-medium text-foreground">Location:</span> {event.location.displayName}
                                   </div>
                                 )}
                               </div>
                               
                               {/* Participants List for scheduled meetings */}
                               {event.attendees && event.attendees.length > 0 && (
                                 <div className="mb-6">
                                   <span className="font-medium text-sm text-foreground">Invited Participants:</span>
                                   <div className="text-sm text-muted-foreground mt-2 p-3 bg-muted rounded-lg">
                                     {formatParticipantList(event.attendees)}
                                   </div>
                                 </div>
                               )}
                               
                               {/* Meeting Description for scheduled meetings */}
                               {event.body?.content && (
                                 <div className="mb-6">
                                   <span className="font-medium text-sm text-foreground">Description:</span>
                                   <div className="text-sm text-muted-foreground mt-2 p-4 bg-muted rounded-lg">
                                     {extractMeetingDescription(event.body.content)}
                                   </div>
                                 </div>
                               )}
                             </div>
                           );
                         }
                         
                         if (status.status === 'happened') {
                           // Show actual meeting data
                           return (
                             <div>
                               <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-sm text-muted-foreground mb-6">
                                 <div>
                                   <span className="font-medium text-foreground">Actual Start:</span> {formatDateTime(event.attendanceReports?.[0]?.meetingStartDateTime || event.start.dateTime)}
                                 </div>
                                 <div>
                                   <span className="font-medium text-foreground">Actual End:</span> {formatDateTime(event.attendanceReports?.[0]?.meetingEndDateTime || event.end.dateTime)}
                                 </div>
                                 <div>
                                   <span className="font-medium text-foreground">Actual Duration:</span> {formatDuration(calculateDuration(event.attendanceReports?.[0]?.meetingStartDateTime || event.start.dateTime, event.attendanceReports?.[0]?.meetingEndDateTime || event.end.dateTime))}
                                 </div>
                                 {(() => {
                                   const actualDuration = calculateDuration(event.attendanceReports?.[0]?.meetingStartDateTime || event.start.dateTime, event.attendanceReports?.[0]?.meetingEndDateTime || event.end.dateTime);
                                   const comparison = getDurationComparison(calculateDuration(event.start.dateTime, event.end.dateTime), actualDuration);
                                   if (comparison) {
                                     return (
                                       <div className="md:col-span-2 lg:col-span-3">
                                         <span className="font-medium text-foreground">vs Scheduled:</span>
                                         <span className={`ml-2 px-2 py-1 rounded text-xs font-medium ${
                                           comparison.isShorter ? 'bg-yellow-100 text-yellow-800' :
                                           comparison.isLonger ? 'bg-blue-100 text-blue-800' :
                                           'bg-green-100 text-green-800'
                                         }`}>
                                           {comparison.isShorter ? '↓' : comparison.isLonger ? '↑' : '='} {Math.abs(comparison.difference)} min ({comparison.differencePercent > 0 ? '+' : ''}{comparison.differencePercent}%)
                                         </span>
                                       </div>
                                     );
                                   }
                                   return null;
                                 })()}
                                 {event.organizer && (
                                   <div>
                                     <span className="font-medium text-foreground">Organizer:</span> {event.organizer.emailAddress.name}
                                   </div>
                                 )}
                                 <div>
                                   <span className="font-medium text-foreground">Attended:</span> {event.attendanceReports?.[0]?.totalParticipantCount || 0} of {event.attendees?.length || 0} invited
                                 </div>
                                 <div>
                                   <span className="font-medium text-foreground">Attendance Rate:</span> {formatAttendanceRate(event.attendanceReports?.[0]?.totalParticipantCount ? (event.attendanceReports[0].totalParticipantCount / (event.attendees?.length || 1)) * 100 : undefined)}
                                 </div>
                                 <div>
                                   <span className="font-medium text-foreground">Type:</span> Teams Meeting
                                 </div>
                               </div>
                               
                               {/* Meeting attendance info */}
                               {event.attendanceReports && event.attendanceReports.length > 0 && (
                                 <div className="mb-6">
                                   <span className="font-medium text-sm text-foreground">Meeting Details:</span>
                                   <div className="text-sm text-muted-foreground mt-2 p-3 bg-green-50 rounded-lg">
                                     <div className="py-1">
                                       <span className="font-medium">Total Participants:</span> {event.attendanceReports[0].totalParticipantCount}
                                     </div>
                                     <div className="py-1">
                                       <span className="font-medium">Meeting Duration:</span> {formatDuration(calculateDuration(event.attendanceReports[0].meetingStartDateTime, event.attendanceReports[0].meetingEndDateTime))}
                                     </div>
                                   </div>
                                 </div>
                               )}
                             </div>
                           );
                         }
                         
                         if (status.status === 'cancelled') {
                           // Show cancelled meeting information
                           return (
                             <div>
                               <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-sm text-muted-foreground mb-6">
                                 <div>
                                   <span className="font-medium text-foreground">Was Scheduled:</span> {formatDateTime(event.start.dateTime)}
                                 </div>
                                 <div>
                                   <span className="font-medium text-foreground">Duration:</span> {formatDuration(calculateDuration(event.start.dateTime, event.end.dateTime))}
                                 </div>
                                 {event.organizer && (
                                   <div>
                                     <span className="font-medium text-foreground">Organizer:</span> {event.organizer.emailAddress.name}
                                   </div>
                                 )}
                                 <div>
                                   <span className="font-medium text-foreground">Invited:</span> {event.attendees?.length || 0} participants
                                 </div>
                                 <div>
                                   <span className="font-medium text-foreground">Attended:</span> 0 participants
                                 </div>
                                 <div>
                                   <span className="font-medium text-foreground">Type:</span> Teams Meeting
                                 </div>
                               </div>
                               
                               {/* Show who was invited but didn't attend */}
                               {event.attendees && event.attendees.length > 0 && (
                                 <div className="mb-6">
                                   <span className="font-medium text-sm text-foreground">Invited but Didn't Attend:</span>
                                   <div className="text-sm text-muted-foreground mt-2 p-3 bg-red-50 rounded-lg">
                                     {formatParticipantList(event.attendees)}
                                   </div>
                                 </div>
                               )}
                               
                               {/* Meeting Description for cancelled meetings */}
                               {event.body?.content && (
                                 <div className="mb-6">
                                   <span className="font-medium text-sm text-foreground">Description:</span>
                                   <div className="text-sm text-muted-foreground mt-2 p-4 bg-muted rounded-lg">
                                     {extractMeetingDescription(event.body.content)}
                                   </div>
                                 </div>
                               )}
                             </div>
                           );
                         }
                         
                         return null;
                       })()}

                       {/* Media Downloads - Show for all meeting types */}
                       <div className="space-y-4">
                         {event.hasRecordings && (
                           <div>
                             <div className="flex items-center mb-3">
                               <svg className="w-5 h-5 text-purple-600 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                 <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                               </svg>
                               <span className="text-sm font-medium text-foreground">Recordings</span>
                             </div>
                             <div className="flex flex-wrap gap-2">
                               {event.recordings?.map((recording, index) => (
                                 <button
                                   key={index}
                                   onClick={() => downloadFile(recording, event, 'recording')}
                                   className="btn btn-sm bg-purple-600 hover:bg-purple-700 text-white"
                                 >
                                   Download Recording {index + 1}
                                 </button>
                               ))}
                             </div>
                           </div>
                         )}
                         
                         {event.hasTranscripts && (
                           <div>
                             <div className="flex items-center mb-3">
                               <svg className="w-5 h-5 text-green-600 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                 <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                               </svg>
                               <span className="text-sm font-medium text-foreground">Transcripts</span>
                             </div>
                             <div className="flex flex-wrap gap-2">
                               {event.transcripts?.map((transcript, index) => (
                                 <button
                                   key={index}
                                   onClick={() => downloadFile(transcript, event, 'transcript')}
                                   className="btn btn-sm bg-green-600 hover:bg-green-700 text-white"
                                 >
                                   Download Transcript {index + 1}
                                 </button>
                               ))}
                             </div>
                           </div>
                         )}
                         
                         {!event.hasRecordings && !event.hasTranscripts && (
                           <div className="text-sm text-muted-foreground italic bg-muted p-3 rounded-lg">
                             No recordings or transcripts available for this meeting.
                           </div>
                         )}
                       </div>
                    </CardContent>
                  )}
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
