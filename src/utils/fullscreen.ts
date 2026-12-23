import { useCallback, useEffect, useState } from 'react';

interface FullscreenDocument extends Document {
  webkitFullscreenElement?: Element | null;
  mozFullScreenElement?: Element | null;
  msFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
  mozCancelFullScreen?: () => Promise<void> | void;
  msExitFullscreen?: () => Promise<void> | void;
  webkitFullscreenEnabled?: boolean;
  mozFullScreenEnabled?: boolean;
  msFullscreenEnabled?: boolean;
}

interface FullscreenElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
  mozRequestFullScreen?: () => Promise<void> | void;
  msRequestFullscreen?: () => Promise<void> | void;
}

export function getFullscreenElement(): Element | null {
  if (typeof document === 'undefined') return null;
  const doc = document as FullscreenDocument;
  return (
    doc.fullscreenElement ??
    doc.webkitFullscreenElement ??
    doc.mozFullScreenElement ??
    doc.msFullscreenElement ??
    null
  );
}

export function isFullscreenActive(): boolean {
  return getFullscreenElement() !== null;
}

export function isFullscreenSupported(): boolean {
  if (typeof document === 'undefined') return false;
  const doc = document as FullscreenDocument;
  const el = document.documentElement as FullscreenElement;
  const hasApi = Boolean(
    el.requestFullscreen ||
      el.webkitRequestFullscreen ||
      el.mozRequestFullScreen ||
      el.msRequestFullscreen
  );
  const enabled =
    doc.fullscreenEnabled ??
    doc.webkitFullscreenEnabled ??
    doc.mozFullScreenEnabled ??
    doc.msFullscreenEnabled ??
    true;
  return hasApi && enabled;
}

/**
 * Enter fullscreen with `navigationUI: 'hide'` to suppress browser toolbar
 * and status/notification chrome where supported.
 */
export async function enterGameFullscreen(): Promise<boolean> {
  if (typeof document === 'undefined') return false;
  if (isFullscreenActive()) return true;
  const el = document.documentElement as FullscreenElement;
  try {
    if (el.requestFullscreen) {
      try {
        await el.requestFullscreen({ navigationUI: 'hide' });
      } catch {
        // Fallback for older browsers rejecting the options bag
        await el.requestFullscreen();
      }
      return isFullscreenActive();
    }
    if (el.webkitRequestFullscreen) {
      await el.webkitRequestFullscreen();
      return isFullscreenActive();
    }
    if (el.mozRequestFullScreen) {
      await el.mozRequestFullScreen();
      return isFullscreenActive();
    }
    if (el.msRequestFullscreen) {
      await el.msRequestFullscreen();
      return isFullscreenActive();
    }
  } catch {
    return false;
  }
  return false;
}

export async function exitGameFullscreen(): Promise<boolean> {
  if (typeof document === 'undefined') return false;
  if (!isFullscreenActive()) return true;
  const doc = document as FullscreenDocument;
  try {
    if (doc.exitFullscreen) {
      await doc.exitFullscreen();
      return !isFullscreenActive();
    }
    if (doc.webkitExitFullscreen) {
      await doc.webkitExitFullscreen();
      return !isFullscreenActive();
    }
    if (doc.mozCancelFullScreen) {
      await doc.mozCancelFullScreen();
      return !isFullscreenActive();
    }
    if (doc.msExitFullscreen) {
      await doc.msExitFullscreen();
      return !isFullscreenActive();
    }
  } catch {
    return false;
  }
  return false;
}

export async function toggleGameFullscreen(): Promise<boolean> {
  if (isFullscreenActive()) {
    await exitGameFullscreen();
    return false;
  }
  return enterGameFullscreen();
}

export function useFullscreenState() {
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() => isFullscreenActive());
  const [isSupported] = useState<boolean>(() => isFullscreenSupported());

  useEffect(() => {
    const sync = () => setIsFullscreen(isFullscreenActive());
    document.addEventListener('fullscreenchange', sync);
    document.addEventListener('webkitfullscreenchange', sync);
    document.addEventListener('mozfullscreenchange', sync);
    document.addEventListener('MSFullscreenChange', sync);
    sync();
    return () => {
      document.removeEventListener('fullscreenchange', sync);
      document.removeEventListener('webkitfullscreenchange', sync);
      document.removeEventListener('mozfullscreenchange', sync);
      document.removeEventListener('MSFullscreenChange', sync);
    };
  }, []);

  const enterFullscreen = useCallback(async () => {
    const ok = await enterGameFullscreen();
    setIsFullscreen(isFullscreenActive());
    return ok;
  }, []);

  const exitFullscreen = useCallback(async () => {
    const ok = await exitGameFullscreen();
    setIsFullscreen(isFullscreenActive());
    return ok;
  }, []);

  const toggleFullscreen = useCallback(async () => {
    const active = await toggleGameFullscreen();
    setIsFullscreen(active);
    return active;
  }, []);

  return {
    isFullscreen,
    isSupported,
    enterFullscreen,
    exitFullscreen,
    toggleFullscreen,
  };
}
