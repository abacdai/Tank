/**
 * Global anti-copy / anti-selection / anti-drag guards for the entire web app.
 * Editable inputs (<input>, <textarea>, contentEditable) stay fully usable
 * so players can still enter names and room codes normally.
 */

function isEditableTarget(target: EventTarget | null): boolean {
  const el =
    target instanceof HTMLElement
      ? target
      : target instanceof Node
        ? target.parentElement
        : null;
  if (!el) return false;
  const tag = el.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') return true;
  if (el.isContentEditable) return true;
  return Boolean(el.closest('input, textarea, [contenteditable="true"]'));
}

export function installAntiCopyGuards(): () => void {
  const preventNonEditable = (e: Event) => {
    if (isEditableTarget(e.target)) return;
    e.preventDefault();
  };

  const handleKeyDown = (e: KeyboardEvent) => {
    if (isEditableTarget(e.target)) return;
    if (!(e.ctrlKey || e.metaKey)) return;
    const key = e.key.toLowerCase();
    // Block copy, cut, select-all, save, view-source, and print shortcuts outside form fields
    if (
      key === 'c' ||
      key === 'x' ||
      key === 'a' ||
      key === 's' ||
      key === 'u' ||
      key === 'p'
    ) {
      e.preventDefault();
    }
  };

  // Prevent iOS Safari pinch-zoom gestures during gameplay while keeping multi-touch pointers intact
  const preventGesture = (e: Event) => {
    if (!document.documentElement.classList.contains('in-match-active')) return;
    e.preventDefault();
  };

  document.addEventListener('contextmenu', preventNonEditable);
  document.addEventListener('copy', preventNonEditable);
  document.addEventListener('cut', preventNonEditable);
  document.addEventListener('dragstart', preventNonEditable);
  document.addEventListener('selectstart', preventNonEditable);
  document.addEventListener('keydown', handleKeyDown, { capture: true });
  document.addEventListener('gesturestart', preventGesture, { passive: false });
  document.addEventListener('gesturechange', preventGesture, { passive: false });

  return () => {
    document.removeEventListener('contextmenu', preventNonEditable);
    document.removeEventListener('copy', preventNonEditable);
    document.removeEventListener('cut', preventNonEditable);
    document.removeEventListener('dragstart', preventNonEditable);
    document.removeEventListener('selectstart', preventNonEditable);
    document.removeEventListener('keydown', handleKeyDown, { capture: true });
    document.removeEventListener('gesturestart', preventGesture);
    document.removeEventListener('gesturechange', preventGesture);
  };
}
