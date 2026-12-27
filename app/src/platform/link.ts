/** Links into the app: a shareable link with a flag, and reading that flag once on arrival. */

/** The app's address, with an optional flag such as "daily" (…/?daily). */
export const appLink = (flag?: string): string => `${location.origin}${location.pathname}${flag ? `?${flag}` : ''}`;

/** Whether the page was opened with this flag; removes it from the address so a reload doesn't act on it again. */
export function takeLinkFlag(flag: string): boolean {
  try {
    const url = new URL(location.href);
    if (!url.searchParams.has(flag)) return false;
    url.searchParams.delete(flag);
    history.replaceState(history.state, '', url.pathname + url.search + url.hash);
    return true;
  } catch {
    return false;
  }
}
