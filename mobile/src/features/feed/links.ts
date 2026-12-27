/** Only absolute https links get an "Open link" button. */
export function isHttpsUrl(url: string | null | undefined): url is string {
  return !!url && /^https:\/\/\S+$/i.test(url.trim());
}
