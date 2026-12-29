/** Links into the app: a shareable link with a flag, and reading that flag once on arrival. */

/** The app's address, with an optional flag such as "daily" (…/?daily) or a value (…/?challenge=…). */
export const appLink = (flag?: string, value?: string): string =>
  `${location.origin}${location.pathname}${flag ? `?${flag}${value !== undefined ? `=${encodeURIComponent(value)}` : ''}` : ''}`;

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

/** The value the page was opened with for this name (…/?challenge=…), or null; removed from the address once read. */
export function takeLinkValue(name: string): string | null {
  try {
    const url = new URL(location.href);
    const value = url.searchParams.get(name);
    if (value === null) return null;
    url.searchParams.delete(name);
    history.replaceState(history.state, '', url.pathname + url.search + url.hash);
    return value;
  } catch {
    return null;
  }
}
