import { useSyncExternalStore, type AnchorHTMLAttributes, type MouseEvent } from 'react';

/** Small history-based router. The app has only a handful of flat routes. */
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
window.addEventListener('popstate', emit);

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

export function navigate(path: string) {
  if (path !== window.location.pathname) {
    window.history.pushState(null, '', path);
    window.scrollTo(0, 0);
    emit();
  }
}

export const usePath = () => useSyncExternalStore(subscribe, () => window.location.pathname);

export function Link({ href, onClick, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  const handle = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    const plain = e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
    if (!e.defaultPrevented && plain) {
      e.preventDefault();
      navigate(href);
    }
  };
  return <a href={href} onClick={handle} {...rest} />;
}
