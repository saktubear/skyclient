const GA_ID_PATTERN = /^G-[A-Z0-9]+$/;

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

let initializedId: string | null = null;

function getMeasurementId(): string | null {
  const raw = import.meta.env.VITE_GA_MEASUREMENT_ID;
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  return GA_ID_PATTERN.test(trimmed) ? trimmed : null;
}

export function isAnalyticsEnabled(): boolean {
  return getMeasurementId() !== null;
}

/**
 * Loads Google Analytics 4 only when VITE_GA_MEASUREMENT_ID is explicitly set
 * to a valid G-XXXXXXXXXX measurement ID. No network requests or scripts run otherwise.
 */
export function initAnalytics(): void {
  if (typeof window === 'undefined' || initializedId) return;

  const measurementId = getMeasurementId();
  if (!measurementId) return;

  initializedId = measurementId;
  window.dataLayer = window.dataLayer || [];
  const gtag = (...args: unknown[]) => {
    window.dataLayer?.push(args);
  };
  window.gtag = gtag;

  gtag('js', new Date());
  gtag('config', measurementId, {
    anonymize_ip: true,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    send_page_view: true,
  });

  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
  document.head.appendChild(script);
}

export function trackPageView(pagePath: string, pageTitle: string): void {
  if (typeof window === 'undefined' || !initializedId || !window.gtag) return;
  window.gtag('event', 'page_view', {
    page_path: pagePath,
    page_title: pageTitle,
    page_location: window.location.href,
  });
}
