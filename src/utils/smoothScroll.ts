let anchorRafId: number | null = null;

function clampScroll(y: number): number {
  const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  return Math.min(maxScroll, Math.max(0, y));
}

export function smoothScrollToY(destinationY: number, durationMs = 520) {
  if (anchorRafId !== null) {
    cancelAnimationFrame(anchorRafId);
    anchorRafId = null;
  }

  const target = clampScroll(destinationY);
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    window.scrollTo({ top: target, behavior: 'instant' as ScrollBehavior });
    return;
  }

  const startY = window.scrollY;
  const distance = target - startY;
  if (Math.abs(distance) < 1) return;

  const startTime = performance.now();

  const step = (now: number) => {
    const elapsed = now - startTime;
    const progress = Math.min(1, elapsed / durationMs);
    const eased = 1 - Math.pow(1 - progress, 4);

    window.scrollTo({
      top: startY + distance * eased,
      behavior: 'instant' as ScrollBehavior,
    });

    if (progress < 1) {
      anchorRafId = requestAnimationFrame(step);
    } else {
      anchorRafId = null;
    }
  };

  anchorRafId = requestAnimationFrame(step);
}

export function smoothScrollToId(id: string, offsetPx = 84) {
  const el = document.getElementById(id);
  if (!el) return;
  const top = id === 'overview' ? 0 : el.getBoundingClientRect().top + window.scrollY - offsetPx;
  smoothScrollToY(top);
}
