/**
 * Utility functions for parsing Microsoft Teams meeting content
 */

/**
 * Extracts meeting description from HTML content
 * @param htmlContent - The HTML content from Microsoft Teams meeting invitation
 * @returns The clean meeting description or fallback message
 */
export function extractMeetingDescription(htmlContent: string): string {
  try {
    // Create a temporary DOM element to parse the HTML
    const parser = new DOMParser();
    const doc = parser.parseFromString(htmlContent, 'text/html');
    
    // Get the body content
    const body = doc.body;
    if (!body) return 'No description available';
    
    // Find the first text node that contains the meeting description
    // The description is typically at the beginning before any divs
    const textContent = body.textContent || '';
    
    // Split by lines and find meaningful content
    const lines = textContent.split('\n').map(line => line.trim()).filter(line => line.length > 0);
    
    // Look for the meeting description - it's usually the first line with bullet points
    for (const line of lines) {
      // Skip separator lines and empty content
      if (line.includes('_'.repeat(20)) || line.includes('_'.repeat(10))) {
        continue;
      }
      
      // Look for bullet points (meeting description)
      if (line.startsWith('-') && line.length > 10) {
        return line;
      }
    }
    
    // If no bullet points found, look for any meaningful content that's not Microsoft Teams related
    for (const line of lines) {
      // Skip Microsoft Teams specific content
      if (line.includes('Microsoft Teams') || 
          line.includes('Join the meeting') || 
          line.includes('Meeting ID:') || 
          line.includes('Passcode:') ||
          line.includes('Meeting options') ||
          line.includes('Need help?')) {
        continue;
      }
      
      // Skip separator lines
      if (line.includes('_'.repeat(10))) {
        continue;
      }
      
      // Return the first meaningful line that's not empty
      if (line.length > 5 && !line.includes('_')) {
        return line;
      }
    }
    
    // If no meaningful content found, return a default message
    return 'No description available';
  } catch (error) {
    console.error('Error parsing meeting description:', error);
    return 'No description available';
  }
}
