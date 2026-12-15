/**
 * Global tap ripple — one pointerdown listener (ref-counted singleton) that
 * spawns a ripple inside whichever <button> was tapped. Works for every
 * button on the page (main actions, room tabs, Admin sheet, login form).
 *
 * Call `installTapRipple()` inside a useEffect; it returns a cleanup fn.
 */
let refCount = 0;
let detach: (() => void) | null = null;

function attach(): () => void {
  const handler = (e: PointerEvent) => {
    const target = e.target as HTMLElement | null;
    const btn = target?.closest("button") as HTMLButtonElement | null;
    if (!btn || btn.disabled) return;

    const rect = btn.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    // Make sure the ripple can be positioned and clipped to the button.
    const cs = window.getComputedStyle(btn);
    if (cs.position === "static") btn.style.position = "relative";
    if (cs.overflow === "visible") btn.style.overflow = "hidden";

    const size = Math.max(rect.width, rect.height) * 2.2;
    const ripple = document.createElement("span");
    ripple.className = "tap-ripple";
    ripple.style.width = `${size}px`;
    ripple.style.height = `${size}px`;
    ripple.style.left = `${e.clientX - rect.left - size / 2}px`;
    ripple.style.top = `${e.clientY - rect.top - size / 2}px`;
    btn.appendChild(ripple);

    window.setTimeout(() => ripple.remove(), 600);
  };

  document.addEventListener("pointerdown", handler);
  return () => document.removeEventListener("pointerdown", handler);
}

export function installTapRipple(): () => void {
  if (refCount === 0) detach = attach();
  refCount += 1;

  let released = false;
  return () => {
    if (released) return;
    released = true;
    refCount -= 1;
    if (refCount === 0 && detach) {
      detach();
      detach = null;
    }
  };
}
