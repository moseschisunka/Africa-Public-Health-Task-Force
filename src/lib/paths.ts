const base = import.meta.env.BASE_URL.replace(/\/$/, '');

/** Prefix an internal path with the deploy base ("/watch/" → "/repo/watch/"). */
export function u(path: string): string {
  if (/^(https?:|mailto:|#|tel:)/.test(path)) return path;
  return `${base}${path.startsWith('/') ? path : `/${path}`}`;
}

/** True when `href` is the current page or one of its ancestors. */
export function isActive(href: string, pathname: string): boolean {
  const full = u(href);
  return pathname === full || pathname.startsWith(full);
}
