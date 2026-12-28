import {collection, doc, serverTimestamp, setDoc} from 'firebase/firestore';
import type {PageRoute} from '../types/store';
import {auth, db, isVerifiedAdminUser} from './firebase';

export const VISITOR_ID_KEY = 'rfl_visitor_id_v1';
export const SESSION_ID_KEY = 'rfl_session_id_v1';
export const SESSION_STARTED_KEY = 'rfl_session_started_v1';
export const EXCLUDED_DEVICE_KEY = 'rfl_analytics_excluded_v1';

export type AnalyticsEventType =
  | 'session_start'
  | 'page_view'
  | 'product_view'
  | 'add_to_bag'
  | 'sms_click'
  | 'order_inquiry';

export type TrafficSource =
  | 'Direct'
  | 'Google Search'
  | 'Instagram'
  | 'TikTok'
  | 'Facebook'
  | 'WhatsApp'
  | 'repforless.com'
  | 'Referral';

export type DeviceCategory = 'Mobile' | 'Desktop' | 'Tablet';

let cachedIsNewVisitor = false;
const lastEventAt = new Map<string, number>();

function generateSafeId(prefix: string): string {
  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/[^a-zA-Z0-9]/g, '').slice(0, 18)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
  return `${prefix}_${randomPart}`.slice(0, 64);
}

export function getOrCreateVisitorId(): {visitorId: string; isNew: boolean} {
  try {
    const existing = localStorage.getItem(VISITOR_ID_KEY);
    if (existing && /^[a-zA-Z0-9_\-]{4,64}$/.test(existing)) {
      return {visitorId: existing, isNew: false};
    }
    const created = generateSafeId('v');
    localStorage.setItem(VISITOR_ID_KEY, created);
    cachedIsNewVisitor = true;
    return {visitorId: created, isNew: true};
  } catch {
    return {visitorId: generateSafeId('v'), isNew: false};
  }
}

export function getOrCreateSessionId(): string {
  try {
    const existing = sessionStorage.getItem(SESSION_ID_KEY);
    if (existing && /^[a-zA-Z0-9_\-]{4,64}$/.test(existing)) {
      return existing;
    }
    const created = generateSafeId('s');
    sessionStorage.setItem(SESSION_ID_KEY, created);
    return created;
  } catch {
    return generateSafeId('s');
  }
}

export function isDeviceExcluded(): boolean {
  try {
    if (localStorage.getItem(EXCLUDED_DEVICE_KEY) === 'true') {
      return true;
    }
  } catch {
    // Ignore storage read errors
  }
  return false;
}

export function setDeviceExcluded(excluded: boolean): void {
  try {
    if (excluded) {
      localStorage.setItem(EXCLUDED_DEVICE_KEY, 'true');
    } else {
      localStorage.removeItem(EXCLUDED_DEVICE_KEY);
    }
  } catch {
    // Ignore storage write errors
  }
}

export function checkExcludeQueryFlag(): boolean {
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('exclude_me') === '1' || params.get('exclude_me') === 'true') {
      setDeviceExcluded(true);
      params.delete('exclude_me');
      const nextSearch = params.toString();
      const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
      window.history.replaceState(null, '', nextUrl);
      return true;
    }
  } catch {
    // Ignore URL errors
  }
  return false;
}

function shouldSkipTracking(): boolean {
  if (isDeviceExcluded()) return true;
  if (isVerifiedAdminUser(auth.currentUser)) {
    setDeviceExcluded(true);
    return true;
  }
  return false;
}

function detectDevice(): DeviceCategory {
  if (typeof navigator === 'undefined') return 'Desktop';
  const ua = navigator.userAgent.toLowerCase();
  const width = typeof window !== 'undefined' ? window.innerWidth : 1280;
  if (/ipad|tablet/.test(ua) || (width >= 768 && width <= 1024 && /android|touch/.test(ua))) {
    return 'Tablet';
  }
  if (/mobi|iphone|android|phone/.test(ua) || width < 768) {
    return 'Mobile';
  }
  return 'Desktop';
}

function detectTrafficSource(): {source: TrafficSource; referrerHost: string} {
  try {
    const ref = document.referrer || '';
    if (!ref) return {source: 'Direct', referrerHost: ''};
    const host = new URL(ref).hostname.toLowerCase().replace(/^www\./, '').slice(0, 100);
    if (!host || host === window.location.hostname.toLowerCase().replace(/^www\./, '')) {
      return {source: 'Direct', referrerHost: ''};
    }
    if (host.includes('repforless.com')) return {source: 'repforless.com', referrerHost: host};
    if (host.includes('google.')) return {source: 'Google Search', referrerHost: host};
    if (host.includes('instagram.com') || host.includes('l.instagram.com')) {
      return {source: 'Instagram', referrerHost: host};
    }
    if (host.includes('tiktok.com')) return {source: 'TikTok', referrerHost: host};
    if (host.includes('facebook.com') || host.includes('fb.com') || host.includes('m.facebook.com')) {
      return {source: 'Facebook', referrerHost: host};
    }
    if (host.includes('whatsapp.com') || host.includes('wa.me')) {
      return {source: 'WhatsApp', referrerHost: host};
    }
    return {source: 'Referral', referrerHost: host};
  } catch {
    return {source: 'Direct', referrerHost: ''};
  }
}

function getDateKey(): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function sanitizeStr(val: string | undefined, maxLen: number): string | undefined {
  if (!val) return undefined;
  const cleaned = val.trim().slice(0, maxLen);
  return cleaned.length > 0 ? cleaned : undefined;
}

async function writeEvent(payload: {
  type: AnalyticsEventType;
  page: string;
  productId?: string;
  productName?: string;
  category?: string;
  value?: number;
}): Promise<void> {
  if (payload.page === 'admin') return;
  if (shouldSkipTracking()) return;

  const dedupeKey = `${payload.type}:${payload.page}:${payload.productId || ''}`;
  const now = Date.now();
  const prev = lastEventAt.get(dedupeKey) || 0;
  if (now - prev < 1500) return;
  lastEventAt.set(dedupeKey, now);

  const {visitorId, isNew} = getOrCreateVisitorId();
  const sessionId = getOrCreateSessionId();
  const {source, referrerHost} = detectTrafficSource();
  const device = detectDevice();
  const dateKey = getDateKey();
  const eventId = generateSafeId('evt');

  const docData: Record<string, unknown> = {
    type: payload.type,
    page: sanitizeStr(payload.page, 64) || 'home',
    source,
    device,
    visitorId,
    sessionId,
    dateKey,
    isNewVisitor: isNew || cachedIsNewVisitor,
    createdAt: serverTimestamp(),
  };

  if (referrerHost) {
    docData.referrerHost = referrerHost;
  }
  const cleanProductId = sanitizeStr(payload.productId, 80);
  const cleanProductName = sanitizeStr(payload.productName, 120);
  const cleanCategory = sanitizeStr(payload.category, 40);
  if (cleanProductId) docData.productId = cleanProductId;
  if (cleanProductName) docData.productName = cleanProductName;
  if (cleanCategory) docData.category = cleanCategory;
  if (typeof payload.value === 'number' && Number.isFinite(payload.value) && payload.value >= 0 && payload.value <= 50000) {
    docData.value = Math.round(payload.value * 100) / 100;
  }

  try {
    await setDoc(doc(collection(db, 'analyticsEvents'), eventId), docData);
    cachedIsNewVisitor = false;
  } catch {
    // Analytics must never interrupt shopping UX
  }
}

export function trackSessionStartOnce(page: PageRoute): void {
  if (page === 'admin') return;
  if (shouldSkipTracking()) return;
  try {
    if (sessionStorage.getItem(SESSION_STARTED_KEY) === 'true') return;
    sessionStorage.setItem(SESSION_STARTED_KEY, 'true');
  } catch {
    // Proceed without sessionStorage guard
  }
  void writeEvent({type: 'session_start', page});
}

export function trackPageView(page: PageRoute): void {
  if (page === 'admin') return;
  trackSessionStartOnce(page);
  void writeEvent({type: 'page_view', page});
}

export function trackProductView(product: {id: string; name: string; category: string; price: number}, page: PageRoute): void {
  if (page === 'admin') return;
  void writeEvent({
    type: 'product_view',
    page,
    productId: product.id,
    productName: product.name,
    category: product.category,
    value: product.price,
  });
}

export function trackAddToBag(
  item: {productId: string; name: string; category: string; unitPrice: number; quantity: number},
  page: PageRoute
): void {
  if (page === 'admin') return;
  void writeEvent({
    type: 'add_to_bag',
    page,
    productId: item.productId,
    productName: item.name,
    category: item.category,
    value: item.unitPrice * item.quantity,
  });
}

export function trackSmsClick(
  page: string,
  product?: {id: string; name: string; category?: string; price?: number}
): void {
  if (page === 'admin') return;
  void writeEvent({
    type: 'sms_click',
    page,
    productId: product?.id,
    productName: product?.name,
    category: product?.category,
    value: product?.price,
  });
}

export function trackOrderInquiry(total: number, page = 'home'): void {
  if (page === 'admin') return;
  void writeEvent({
    type: 'order_inquiry',
    page,
    value: total,
  });
}
