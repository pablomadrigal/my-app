'use client';

import { useState } from 'react';
import Link from 'next/link';
import Header from '../../components/ui/header';
import { Card, CardContent, CardHeader } from '../../components/ui/card';
import Loading from '../../components/ui/loading';

interface CalendarEvent {
  id: string;
  subject: string;
  start: {
    dateTime: string;
    timeZone: string;
  };
  end: {
    dateTime: string;
    timeZone: string;
  };
  isOnlineMeeting: boolean;
  onlineMeeting?: {
    joinUrl: string;
  };
}

export default function AdminPage() {
  const [userEmail, setUserEmail] = useState('');
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchedEmail, setSearchedEmail] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userEmail.trim()) return;

    try {
      setLoading(true);
      setError(null);
      
      const response = await fetch('/api/admin/calls', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ userEmail: userEmail.trim() }),
      });
      
      if (response.status === 401) {
        setError('No autorizado. Debes iniciar sesión como administrador.');
        return;
      }
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al obtener las llamadas del empleado');
      }
      
      const data = await response.json();
      setEvents(data.value || []);
      setSearchedEmail(userEmail.trim());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ocurrió un error');
    } finally {
      setLoading(false);
    }
  };

  const formatDateTime = (dateTime: string) => {
    return new Date(dateTime).toLocaleString();
  };

  return (
    <div className="min-h-screen bg-background">
      <Header 
        title="Admin Panel"
        description="View employee Teams meeting data and analytics"
      >
        <Link 
          href="/" 
          className="btn btn-outline btn-sm"
        >
          Back to Home
        </Link>
      </Header>
      
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Card className="mb-8">
          <CardHeader>
            <h2 className="text-xl font-semibold">Search Employee Meetings</h2>
            <p className="text-muted-foreground">
              Enter an employee's email address to view their Teams meeting history
            </p>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-4">
              <div className="flex-1">
                <label htmlFor="userEmail" className="block text-sm font-medium text-foreground mb-2">
                  Employee Email
                </label>
                <input 
                  type="email" 
                  id="userEmail" 
                  value={userEmail}
                  onChange={(e) => setUserEmail(e.target.value)}
                  required 
                  className="input" 
                  placeholder="user@example.com" 
                />
              </div>
              <div className="flex items-end">
                <button 
                  type="submit" 
                  disabled={loading}
                  className="btn btn-primary w-full sm:w-auto"
                >
                  {loading ? 'Searching...' : 'Search Employee Meetings'}
                </button>
              </div>
            </form>
          </CardContent>
        </Card>

        {error && (
          <Card className="mb-6">
            <CardContent>
              <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                <div className="flex items-center mb-2">
                  <svg className="w-5 h-5 text-red-600 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <h3 className="text-lg font-semibold text-red-800">Error</h3>
                </div>
                <p className="text-red-700">{error}</p>
              </div>
            </CardContent>
          </Card>
        )}

        {searchedEmail && (
          <Card className="mb-6">
            <CardHeader>
              <h2 className="text-xl font-semibold">
                Teams Meetings for: {searchedEmail}
              </h2>
            </CardHeader>
          </Card>
        )}

        {loading && (
          <Card>
            <CardContent>
              <Loading message="Loading meetings..." size="lg" />
            </CardContent>
          </Card>
        )}

        {!loading && searchedEmail && events.length === 0 && !error && (
          <Card>
            <CardContent>
              <div className="text-center py-12">
                <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mx-auto mb-4">
                  <svg className="w-8 h-8 text-muted-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                  </svg>
                </div>
                <h3 className="text-lg font-semibold text-foreground mb-2">No Teams meetings found</h3>
                <p className="text-muted-foreground">No meetings were found for this employee.</p>
              </div>
            </CardContent>
          </Card>
        )}

        {!loading && events.length > 0 && (
          <div className="space-y-6">
            {events.map((event) => (
              <Card key={event.id} hover>
                <CardHeader>
                  <h3 className="text-xl font-semibold text-foreground">{event.subject}</h3>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-muted-foreground mb-4">
                    <div>
                      <span className="font-medium text-foreground">Start:</span> {formatDateTime(event.start.dateTime)}
                    </div>
                    <div>
                      <span className="font-medium text-foreground">End:</span> {formatDateTime(event.end.dateTime)}
                    </div>
                  </div>
                  {event.onlineMeeting?.joinUrl && (
                    <div>
                      <a 
                        href={event.onlineMeeting.joinUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-primary btn-sm"
                      >
                        <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                        </svg>
                        Join Meeting
                      </a>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
