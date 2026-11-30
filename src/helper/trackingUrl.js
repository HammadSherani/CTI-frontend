// A courier in test mode answers with a placeholder address (example.com), which tracks nothing.
export function isRealTrackingUrl(url) {
  try {
    const { protocol, hostname } = new URL(url);
    return /^https?:$/.test(protocol) && !/(^|.)example.(com|org|net)$/i.test(hostname);
  } catch {
    return false;
  }
}
