/** Path part of a request URL for the access log: the full original path, never the query string. */
export function logPath(originalUrl: string): string {
  const q = originalUrl.indexOf('?');
  const path = q === -1 ? originalUrl : originalUrl.slice(0, q);
  return path.length > 200 ? `${path.slice(0, 200)}...` : path;
}
