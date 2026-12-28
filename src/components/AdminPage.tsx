import {useCallback, useEffect, useMemo, useState, type FormEvent} from 'react';
import {onAuthStateChanged, signInWithPopup, signOut, type User} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  CheckSquare,
  Copy,
  Eye,
  Lightbulb,
  Lock,
  LogOut,
  MessageSquare,
  Monitor,
  Plus,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Square,
  Tablet,
  Trash2,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {CATALOG_PRODUCTS} from '../data/catalog';
import {
  getOrCreateVisitorId,
  isDeviceExcluded,
  setDeviceExcluded,
  type AnalyticsEventType,
  type DeviceCategory,
  type TrafficSource,
} from '../lib/analyticsTracker';
import {
  ADMIN_EMAIL,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  isVerifiedAdminUser,
  OperationType,
} from '../lib/firebase';
import type {PageRoute} from '../types/store';

interface AdminPageProps {
  onNavigate: (route: PageRoute) => void;
}

interface StoredAnalyticsEvent {
  id: string;
  type: AnalyticsEventType;
  page: string;
  productId?: string;
  productName?: string;
  category?: string;
  source: TrafficSource;
  referrerHost?: string;
  device: DeviceCategory;
  visitorId: string;
  sessionId: string;
  dateKey: string;
  isNewVisitor: boolean;
  value?: number;
  createdAt?: Timestamp | null;
}

type TodoCategory = 'Traffic' | 'Conversion' | 'Product' | 'Trust' | 'Technical' | 'Marketing';
type TodoPriority = 'high' | 'medium' | 'low';

interface AdminTodoItem {
  id: string;
  title: string;
  category: TodoCategory;
  priority: TodoPriority;
  status: 'open' | 'done';
  reason?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

interface ImprovementIdea {
  id: string;
  title: string;
  category: TodoCategory;
  priority: TodoPriority;
  reason: string;
}

type AdminTab = 'overview' | 'pages' | 'todos' | 'feed' | 'exclusion';
type DateRange = '7d' | '30d' | 'all';

const PAGE_LABELS: Record<string, string> = {
  home: 'Home Page',
  trainers: 'Trainers',
  clothing: 'Clothing',
  'watches-jewellery': 'Watches & 925 Jewellery',
  valentines: 'Seasonal & Holiday Gifts',
  belts: 'Designer Belts',
  'b2b-watches': 'B2B Wholesale Watches',
  'scratch-cards': 'Scratch Cards',
  reviews: 'Reviews',
  contact: 'Contact & FAQ',
};

const EVENT_META: Record<AnalyticsEventType, {label: string; color: string}> = {
  session_start: {label: 'New Visit', color: 'text-sky-300 border-sky-700/60 bg-sky-950/50'},
  page_view: {label: 'Page View', color: 'text-zinc-200 border-zinc-700 bg-zinc-900'},
  product_view: {label: 'Product View', color: 'text-[#CCFF00] border-[#CCFF00]/40 bg-[#CCFF00]/10'},
  add_to_bag: {label: 'Add to Bag', color: 'text-emerald-300 border-emerald-700/60 bg-emerald-950/50'},
  sms_click: {label: 'SMS Order Click', color: 'text-amber-300 border-amber-700/60 bg-amber-950/50'},
  order_inquiry: {label: 'Order Logged', color: 'text-lime-300 border-lime-500/60 bg-lime-950/60'},
};

const TODO_CATEGORIES: TodoCategory[] = [
  'Traffic',
  'Conversion',
  'Product',
  'Trust',
  'Technical',
  'Marketing',
];

function formatDateKey(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatShortDate(dateKey: string): string {
  const parts = dateKey.split('-');
  if (parts.length !== 3) return dateKey;
  const dt = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])));
  return dt.toLocaleDateString('en-GB', {day: 'numeric', month: 'short'});
}

function formatTimeAgo(ts?: Timestamp | null): string {
  if (!ts || typeof ts.toMillis !== 'function') return 'Just now';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts.toMillis()) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return `${Math.floor(diffHr / 24)}d ago`;
}

export function AdminPage({onNavigate}: AdminPageProps) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState('');
  const [signingIn, setSigningIn] = useState(false);

  const [tab, setTab] = useState<AdminTab>('overview');
  const [dateRange, setDateRange] = useState<DateRange>('30d');
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState('');
  const [lastRefreshed, setLastRefreshed] = useState<Date | null>(null);

  const [rawEvents, setRawEvents] = useState<StoredAnalyticsEvent[]>([]);
  const [excludedIds, setExcludedIds] = useState<string[]>([]);
  const [excludedNotes, setExcludedNotes] = useState('');
  const [localExcluded, setLocalExcluded] = useState<boolean>(() => isDeviceExcluded());
  const [currentVisitorId] = useState<string>(() => getOrCreateVisitorId().visitorId);
  const [copiedLink, setCopiedLink] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [purging, setPurging] = useState(false);
  const [statusNotice, setStatusNotice] = useState('');

  const [todos, setTodos] = useState<AdminTodoItem[]>([]);
  const [todoFilter, setTodoFilter] = useState<'all' | 'open' | 'done'>('all');
  const [newTodoTitle, setNewTodoTitle] = useState('');
  const [newTodoCategory, setNewTodoCategory] = useState<TodoCategory>('Conversion');
  const [newTodoPriority, setNewTodoPriority] = useState<TodoPriority>('high');
  const [savingTodo, setSavingTodo] = useState(false);

  const [manualExcludeId, setManualExcludeId] = useState('');

  const isAdmin = isVerifiedAdminUser(user);

  const showNotice = useCallback((msg: string) => {
    setStatusNotice(msg);
    setTimeout(() => setStatusNotice(''), 3500);
  }, []);

  const persistAdminConfig = useCallback(async (ids: string[], notes: string) => {
    const cleanIds = Array.from(new Set(ids.map((id) => id.trim()).filter((id) => /^[a-zA-Z0-9_\-]{4,64}$/.test(id)))).slice(0, 50);
    const cleanNotes = notes.slice(0, 400);
    const ref = doc(db, 'adminSettings', 'config');
    try {
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        await setDoc(ref, {
          excludedVisitorIds: cleanIds,
          excludedLabelNotes: cleanNotes,
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(ref, {
          excludedVisitorIds: cleanIds,
          excludedLabelNotes: cleanNotes,
          updatedAt: serverTimestamp(),
        });
      }
      setExcludedIds(cleanIds);
      setExcludedNotes(cleanNotes);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'adminSettings/config');
    }
  }, []);

  const loadAdminData = useCallback(async (autoExcludeCurrentDevice = false) => {
    setLoadingData(true);
    setDataError('');
    try {
      // 1. Load exclusion config
      let currentIds: string[] = [];
      let currentNotes = 'Owner phone & logged-in admin browser';
      try {
        const configSnap = await getDoc(doc(db, 'adminSettings', 'config'));
        if (configSnap.exists()) {
          const data = configSnap.data() as {excludedVisitorIds?: string[]; excludedLabelNotes?: string};
          currentIds = Array.isArray(data.excludedVisitorIds) ? data.excludedVisitorIds : [];
          currentNotes = typeof data.excludedLabelNotes === 'string' ? data.excludedLabelNotes : currentNotes;
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, 'adminSettings/config');
      }

      // Auto-exclude the logged-in admin's current device ID (e.g., phone)
      if (autoExcludeCurrentDevice && currentVisitorId && !currentIds.includes(currentVisitorId)) {
        const nextIds = [currentVisitorId, ...currentIds].slice(0, 50);
        await persistAdminConfig(nextIds, currentNotes);
        currentIds = nextIds;
        setDeviceExcluded(true);
        setLocalExcluded(true);
      } else {
        setExcludedIds(currentIds);
        setExcludedNotes(currentNotes);
      }

      // 2. Load bounded analytics events (newest 500)
      try {
        const eventsQuery = query(
          collection(db, 'analyticsEvents'),
          orderBy('createdAt', 'desc'),
          limit(500)
        );
        const eventsSnap = await getDocs(eventsQuery);
        const parsedEvents: StoredAnalyticsEvent[] = eventsSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<StoredAnalyticsEvent, 'id'>),
        }));
        setRawEvents(parsedEvents);
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, 'analyticsEvents');
      }

      // 3. Load bounded admin todos (newest 100)
      try {
        const todosQuery = query(
          collection(db, 'adminTodos'),
          orderBy('createdAt', 'desc'),
          limit(100)
        );
        const todosSnap = await getDocs(todosQuery);
        const parsedTodos: AdminTodoItem[] = todosSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<AdminTodoItem, 'id'>),
        }));
        setTodos(parsedTodos);
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, 'adminTodos');
      }

      setLastRefreshed(new Date());
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to load analytics data.';
      setDataError(msg);
    } finally {
      setLoadingData(false);
    }
  }, [currentVisitorId, persistAdminConfig]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      if (isVerifiedAdminUser(currentUser)) {
        // Permanently mark this device excluded as soon as admin logs in
        setDeviceExcluded(true);
        setLocalExcluded(true);
        void loadAdminData(true);
      }
    });
    return () => unsub();
  }, [loadAdminData]);

  async function handleGoogleSignIn() {
    setSigningIn(true);
    setAuthError('');
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (!isVerifiedAdminUser(cred.user)) {
        setAuthError(`Signed in as ${cred.user.email || 'unknown'}. Only ${ADMIN_EMAIL} is authorized.`);
      } else {
        setDeviceExcluded(true);
        setLocalExcluded(true);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in cancelled or blocked.';
      setAuthError(msg);
    } finally {
      setSigningIn(false);
    }
  }

  async function handleSignOut() {
    await signOut(auth);
    setRawEvents([]);
    setTodos([]);
    setAuthError('');
  }

  // Filter out excluded device events AND apply selected date range
  const excludedSet = useMemo(() => new Set(excludedIds), [excludedIds]);
  const excludedEventMatches = useMemo(
    () => rawEvents.filter((evt) => excludedSet.has(evt.visitorId)),
    [rawEvents, excludedSet]
  );

  const filteredEvents = useMemo(() => {
    const now = new Date();
    const cutoffKey =
      dateRange === '7d'
        ? formatDateKey(new Date(now.getTime() - 6 * 86400000))
        : dateRange === '30d'
          ? formatDateKey(new Date(now.getTime() - 29 * 86400000))
          : '';
    return rawEvents.filter((evt) => {
      if (excludedSet.has(evt.visitorId)) return false;
      if (cutoffKey && evt.dateKey < cutoffKey) return false;
      return true;
    });
  }, [rawEvents, excludedSet, dateRange]);

  // Compute aggregated metrics
  const stats = useMemo(() => {
    const uniqueVisitors = new Set<string>();
    const sessions = new Set<string>();
    let pageViews = 0;
    let productViews = 0;
    let bagAdds = 0;
    let smsClicks = 0;
    let orderInquiries = 0;
    let newVisitors = 0;
    const newVisitorSeen = new Set<string>();

    const byDay = new Map<string, {dateKey: string; label: string; pageViews: number; productViews: number; visitors: Set<string>; intent: number}>();
    const bySource = new Map<string, number>();
    const byDevice = new Map<DeviceCategory, number>([
      ['Mobile', 0],
      ['Desktop', 0],
      ['Tablet', 0],
    ]);
    const byPage = new Map<string, {page: string; label: string; views: number; visitors: Set<string>; productViews: number; bagAdds: number; smsClicks: number}>();
    const byProduct = new Map<string, {productId: string; name: string; category: string; views: number; bagAdds: number; smsClicks: number}>();

    // Seed continuous date axis for 7d/30d
    if (dateRange !== 'all') {
      const days = dateRange === '7d' ? 7 : 30;
      const now = new Date();
      for (let i = days - 1; i >= 0; i -= 1) {
        const key = formatDateKey(new Date(now.getTime() - i * 86400000));
        byDay.set(key, {dateKey: key, label: formatShortDate(key), pageViews: 0, productViews: 0, visitors: new Set(), intent: 0});
      }
    }

    for (const evt of filteredEvents) {
      uniqueVisitors.add(evt.visitorId);
      sessions.add(evt.sessionId);
      if (evt.isNewVisitor && !newVisitorSeen.has(evt.visitorId)) {
        newVisitorSeen.add(evt.visitorId);
        newVisitors += 1;
      }

      if (!byDay.has(evt.dateKey)) {
        byDay.set(evt.dateKey, {
          dateKey: evt.dateKey,
          label: formatShortDate(evt.dateKey),
          pageViews: 0,
          productViews: 0,
          visitors: new Set(),
          intent: 0,
        });
      }
      const dayEntry = byDay.get(evt.dateKey)!;
      dayEntry.visitors.add(evt.visitorId);

      if (evt.type === 'session_start') {
        bySource.set(evt.source, (bySource.get(evt.source) || 0) + 1);
        byDevice.set(evt.device, (byDevice.get(evt.device) || 0) + 1);
      }

      const pageKey = evt.page || 'home';
      if (!byPage.has(pageKey)) {
        byPage.set(pageKey, {
          page: pageKey,
          label: PAGE_LABELS[pageKey] || pageKey,
          views: 0,
          visitors: new Set(),
          productViews: 0,
          bagAdds: 0,
          smsClicks: 0,
        });
      }
      const pageEntry = byPage.get(pageKey)!;
      pageEntry.visitors.add(evt.visitorId);

      if (evt.type === 'page_view') {
        pageViews += 1;
        dayEntry.pageViews += 1;
        pageEntry.views += 1;
      } else if (evt.type === 'product_view') {
        productViews += 1;
        dayEntry.productViews += 1;
        pageEntry.productViews += 1;
      } else if (evt.type === 'add_to_bag') {
        bagAdds += 1;
        dayEntry.intent += 1;
        pageEntry.bagAdds += 1;
      } else if (evt.type === 'sms_click') {
        smsClicks += 1;
        dayEntry.intent += 1;
        pageEntry.smsClicks += 1;
      } else if (evt.type === 'order_inquiry') {
        orderInquiries += 1;
        dayEntry.intent += 1;
      }

      if (evt.productId) {
        if (!byProduct.has(evt.productId)) {
          const catalogItem = CATALOG_PRODUCTS.find((p) => p.id === evt.productId);
          byProduct.set(evt.productId, {
            productId: evt.productId,
            name: evt.productName || catalogItem?.name || evt.productId,
            category: evt.category || catalogItem?.category || 'other',
            views: 0,
            bagAdds: 0,
            smsClicks: 0,
          });
        }
        const prod = byProduct.get(evt.productId)!;
        if (evt.type === 'product_view') prod.views += 1;
        if (evt.type === 'add_to_bag') prod.bagAdds += 1;
        if (evt.type === 'sms_click') prod.smsClicks += 1;
      }
    }

    // Fallback source/device count from page_views if no session_start fired
    if (Array.from(bySource.values()).reduce((a, b) => a + b, 0) === 0 && filteredEvents.length > 0) {
      const seenSession = new Set<string>();
      for (const evt of filteredEvents) {
        if (!seenSession.has(evt.sessionId)) {
          seenSession.add(evt.sessionId);
          bySource.set(evt.source, (bySource.get(evt.source) || 0) + 1);
          byDevice.set(evt.device, (byDevice.get(evt.device) || 0) + 1);
        }
      }
    }

    const dailySeries = Array.from(byDay.values())
      .sort((a, b) => a.dateKey.localeCompare(b.dateKey))
      .map((d) => ({
        label: d.label,
        pageViews: d.pageViews,
        productViews: d.productViews,
        visitors: d.visitors.size,
        intent: d.intent,
      }));

    const sourceList = Array.from(bySource.entries())
      .map(([name, count]) => ({name, count}))
      .sort((a, b) => b.count - a.count);

    const deviceTotal = Array.from(byDevice.values()).reduce((a, b) => a + b, 0);
    const deviceList = (['Mobile', 'Desktop', 'Tablet'] as DeviceCategory[]).map((name) => ({
      name,
      count: byDevice.get(name) || 0,
      pct: deviceTotal > 0 ? Math.round(((byDevice.get(name) || 0) / deviceTotal) * 100) : 0,
    }));

    const pageList = Array.from(byPage.values())
      .map((p) => {
        const intent = p.bagAdds + p.smsClicks;
        const share = pageViews > 0 ? Math.round((p.views / pageViews) * 100) : 0;
        const rate = p.views > 0 ? Math.round((intent / p.views) * 100) : 0;
        return {
          page: p.page,
          label: p.label,
          views: p.views,
          visitors: p.visitors.size,
          productViews: p.productViews,
          bagAdds: p.bagAdds,
          smsClicks: p.smsClicks,
          intent,
          share,
          rate,
        };
      })
      .sort((a, b) => b.views - a.views);

    const productList = Array.from(byProduct.values())
      .map((p) => {
        const intent = p.bagAdds + p.smsClicks;
        const rate = p.views > 0 ? Math.round((intent / p.views) * 100) : 0;
        const catalogItem = CATALOG_PRODUCTS.find((item) => item.id === p.productId);
        return {...p, intent, rate, image: catalogItem?.image};
      })
      .sort((a, b) => b.views + b.intent * 2 - (a.views + a.intent * 2));

    const totalIntent = bagAdds + smsClicks + orderInquiries;
    const conversionRate = sessions.size > 0 ? Math.min(100, Math.round((totalIntent / sessions.size) * 100)) : 0;

    return {
      uniqueVisitors: uniqueVisitors.size,
      newVisitors,
      sessions: sessions.size,
      pageViews,
      productViews,
      bagAdds,
      smsClicks,
      orderInquiries,
      totalIntent,
      conversionRate,
      dailySeries,
      sourceList,
      deviceList,
      pageList,
      productList,
    };
  }, [filteredEvents, dateRange]);

  // Dynamic "What's Working Best" + "Next Improvement Ideas"
  const insights = useMemo(() => {
    const topPage = stats.pageList[0];
    const topSource = stats.sourceList[0];
    const topProduct = stats.productList[0];
    const mobileShare = stats.deviceList.find((d) => d.name === 'Mobile')?.pct || 0;

    const visitedPages = new Set(stats.pageList.filter((p) => p.views > 0).map((p) => p.page));
    const lowTrafficCorePages = ['watches-jewellery', 'trainers', 'b2b-watches', 'scratch-cards', 'reviews'].filter(
      (p) => !visitedPages.has(p)
    );

    const ideas: ImprovementIdea[] = [];

    if (topPage && topPage.views >= 3 && topPage.intent === 0) {
      ideas.push({
        id: `idea-convert-${topPage.page}`,
        title: `Boost conversions on ${topPage.label} with a pinned SMS / bundle prompt`,
        category: 'Conversion',
        priority: 'high',
        reason: `${topPage.label} has ${topPage.views} views but 0 bag or SMS clicks yet. Adding a bundle offer or clear "Text 07376123341" CTA above the fold can turn browsers into buyers.`,
      });
    }

    if (topProduct && topProduct.views >= 2) {
      ideas.push({
        id: `idea-prod-${topProduct.productId}`,
        title: `Feature "${topProduct.name}" at the top of the homepage & Instagram stories`,
        category: 'Product',
        priority: 'high',
        reason: `It's currently your #1 viewed product (${topProduct.views} views, ${topProduct.intent} order intents). Showcasing extra angles or Box & Papers value will lift sales.`,
      });
    }

    if (mobileShare >= 60 || stats.sessions === 0) {
      ideas.push({
        id: 'idea-mobile-speed',
        title: 'Test checkout & Rolex Box/Papers toggle speed on mobile',
        category: 'Technical',
        priority: 'high',
        reason:
          stats.sessions > 0
            ? `${mobileShare}% of your tracked visits are on Mobile. Tightening mobile card spacing & thumb-friendly SMS buttons increases order completions.`
            : 'Most UK streetwear & watch shoppers browse on phones. Verify your SMS links and Box & Papers buttons work smoothly on Samsung Browser and Safari.',
      });
    }

    if (topSource && topSource.name === 'Direct') {
      ideas.push({
        id: 'idea-social-traffic',
        title: 'Post short video clips on TikTok & Instagram Reels linking to /watches-jewellery',
        category: 'Traffic',
        priority: 'high',
        reason: `Most current traffic is Direct. Fresh Reels/TikToks showing Rolex Bluesy, Zombie, Root Beer & Day-Date wrist rolls bring free high-intent UK buyers.`,
      });
    } else if (topSource) {
      ideas.push({
        id: 'idea-double-down',
        title: `Double down on ${topSource.name} — your #1 traffic driver`,
        category: 'Marketing',
        priority: 'medium',
        reason: `${topSource.name} brought ${topSource.count} visits in this period. Post 3x/week with direct links to top-performing pages.`,
      });
    }

    if (lowTrafficCorePages.length > 0) {
      const target = PAGE_LABELS[lowTrafficCorePages[0]] || lowTrafficCorePages[0];
      ideas.push({
        id: `idea-promote-${lowTrafficCorePages[0]}`,
        title: `Drive traffic to ${target} from your homepage banner`,
        category: 'Traffic',
        priority: 'medium',
        reason: `${target} has zero recorded visits in this period. Highlighting it in the Hero strip or social bio sends shoppers straight to it.`,
      });
    }

    ideas.push({
      id: 'idea-reviews-growth',
      title: 'Text recent buyers asking for a 20-second review on /reviews',
      category: 'Trust',
      priority: 'medium',
      reason: 'Adding fresh dated customer reviews alongside your existing 20 genuine reviews builds instant trust for first-time Bank Transfer buyers.',
    });

    ideas.push({
      id: 'idea-seo-titles',
      title: 'Submit repsforless.co.uk sitemap to Google Search Console',
      category: 'Traffic',
      priority: 'medium',
      reason: 'Helps your trainers, Rolex Submariner/Datejust/Day-Date, and 925 chain pages appear in organic Google UK search results.',
    });

    ideas.push({
      id: 'idea-b2b-followups',
      title: 'Promote B2B Wholesale Watches (£3/watch) in UK reseller Facebook groups',
      category: 'Marketing',
      priority: 'low',
      reason: 'Bulk watch lots give much larger order values per SMS inquiry than single retail items.',
    });

    return {topPage, topSource, topProduct, mobileShare, ideas};
  }, [stats]);

  async function handleAddTodo(e: FormEvent) {
    e.preventDefault();
    const title = newTodoTitle.trim().slice(0, 140);
    if (!title) return;
    setSavingTodo(true);
    try {
      const todoId = `todo_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
      await setDoc(doc(db, 'adminTodos', todoId), {
        title,
        category: newTodoCategory,
        priority: newTodoPriority,
        status: 'open',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setNewTodoTitle('');
      showNotice('Added task to your admin to-do list.');
      await loadAdminData(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'adminTodos');
    } finally {
      setSavingTodo(false);
    }
  }

  async function handleAddIdeaToTodo(idea: ImprovementIdea) {
    const alreadyExists = todos.some((t) => t.title.toLowerCase() === idea.title.toLowerCase());
    if (alreadyExists) {
      showNotice('That idea is already on your to-do list.');
      return;
    }
    setSavingTodo(true);
    try {
      const todoId = `todo_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
      await setDoc(doc(db, 'adminTodos', todoId), {
        title: idea.title.slice(0, 140),
        category: idea.category,
        priority: idea.priority,
        status: 'open',
        reason: idea.reason.slice(0, 280),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      showNotice('Saved improvement idea to your To-Do list.');
      await loadAdminData(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'adminTodos');
    } finally {
      setSavingTodo(false);
    }
  }

  async function handleToggleTodo(item: AdminTodoItem) {
    const nextStatus = item.status === 'done' ? 'open' : 'done';
    setTodos((prev) => prev.map((t) => (t.id === item.id ? {...t, status: nextStatus} : t)));
    try {
      await updateDoc(doc(db, 'adminTodos', item.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `adminTodos/${item.id}`);
    }
  }

  async function handleDeleteTodo(id: string) {
    setTodos((prev) => prev.filter((t) => t.id !== id));
    try {
      await deleteDoc(doc(db, 'adminTodos', id));
      showNotice('Task deleted.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `adminTodos/${id}`);
    }
  }

  async function handleToggleExcludeCurrentDevice() {
    setSavingSettings(true);
    try {
      const nextLocal = !localExcluded;
      setDeviceExcluded(nextLocal);
      setLocalExcluded(nextLocal);
      const nextIds = nextLocal
        ? Array.from(new Set([currentVisitorId, ...excludedIds]))
        : excludedIds.filter((id) => id !== currentVisitorId);
      await persistAdminConfig(nextIds, excludedNotes);
      showNotice(
        nextLocal
          ? 'This device is now excluded from all past & future stats.'
          : 'This device exclusion has been turned off.'
      );
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleAddManualExcludedId(e: FormEvent) {
    e.preventDefault();
    const cleaned = manualExcludeId.trim();
    if (!/^[a-zA-Z0-9_\-]{4,64}$/.test(cleaned)) {
      showNotice('Enter a valid visitor ID (letters, numbers, _ or -).');
      return;
    }
    setSavingSettings(true);
    try {
      await persistAdminConfig([cleaned, ...excludedIds], excludedNotes);
      setManualExcludeId('');
      showNotice(`Excluded visitor ID ${cleaned}.`);
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleRemoveExcludedId(idToRemove: string) {
    setSavingSettings(true);
    try {
      await persistAdminConfig(
        excludedIds.filter((id) => id !== idToRemove),
        excludedNotes
      );
      if (idToRemove === currentVisitorId) {
        setDeviceExcluded(false);
        setLocalExcluded(false);
      }
      showNotice(`Removed ${idToRemove} from exclusion list.`);
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleSaveNotes() {
    setSavingSettings(true);
    try {
      await persistAdminConfig(excludedIds, excludedNotes);
      showNotice('Saved exclusion notes.');
    } finally {
      setSavingSettings(false);
    }
  }

  async function handlePurgeExcludedEvents() {
    if (excludedEventMatches.length === 0) {
      showNotice('No stored events match your excluded devices.');
      return;
    }
    setPurging(true);
    try {
      const toDelete = excludedEventMatches.slice(0, 450);
      const batch = writeBatch(db);
      for (const evt of toDelete) {
        batch.delete(doc(db, 'analyticsEvents', evt.id));
      }
      await batch.commit();
      showNotice(`Permanently removed ${toDelete.length} event(s) from excluded devices.`);
      await loadAdminData(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, 'analyticsEvents');
    } finally {
      setPurging(false);
    }
  }

  const excludeLink = typeof window !== 'undefined' ? `${window.location.origin}/?exclude_me=1` : 'https://repsforless.co.uk/?exclude_me=1';

  const visibleTodos = useMemo(() => {
    if (todoFilter === 'open') return todos.filter((t) => t.status === 'open');
    if (todoFilter === 'done') return todos.filter((t) => t.status === 'done');
    return todos;
  }, [todos, todoFilter]);

  const openTodoCount = todos.filter((t) => t.status === 'open').length;

  // --- Gate 1: Auth Initializing ---
  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#141416] text-zinc-200 flex items-center justify-center p-6">
        <div className="border border-zinc-800 bg-[#1a1a1e] px-6 py-4 text-sm font-mono text-zinc-400">
          Checking admin access…
        </div>
      </div>
    );
  }

  // --- Gate 2: Not Signed In OR Wrong Google Account ---
  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-[#141416] text-zinc-100 flex items-center justify-center p-4">
        <div className="w-full max-w-md border border-zinc-800 bg-[#1a1a1e] p-8 space-y-6">
          <div className="flex items-center justify-between">
            <div className="inline-flex items-center gap-2 text-[#CCFF00]">
              <Lock className="h-4 w-4" />
              <span className="text-xs font-semibold uppercase tracking-wider">Private Area</span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-white cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Storefront</span>
            </button>
          </div>

          <div>
            <h1 className="font-display text-4xl font-black tracking-tight text-white mb-2">
              <span className="text-[#CCFF00]">REPS</span>FORLESS Admin
            </h1>
            <p className="text-sm text-zinc-400 leading-relaxed">
              Owner-only analytics, page performance, improvement checklist, and device exclusion controls. Restricted to{' '}
              <span className="font-mono text-zinc-200">{ADMIN_EMAIL}</span>.
            </p>
          </div>

          {user && !isAdmin && (
            <div className="border border-red-500/40 bg-red-950/30 p-4 space-y-3">
              <div className="flex items-start gap-2 text-red-300 text-xs leading-relaxed">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>
                  Access denied for <strong className="text-white">{user.email || 'this account'}</strong>. Sign out and sign back in with{' '}
                  <span className="font-mono">{ADMIN_EMAIL}</span>.
                </span>
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full border border-zinc-700 bg-[#141416] px-4 py-2 text-xs font-semibold text-zinc-200 hover:border-white cursor-pointer"
              >
                Sign Out
              </button>
            </div>
          )}

          {authError && !user && (
            <p className="border border-red-500/40 bg-red-950/30 p-3 text-xs text-red-300">{authError}</p>
          )}

          {!user && (
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={signingIn}
              className="w-full inline-flex items-center justify-center gap-2 bg-[#CCFF00] px-5 py-3 text-sm font-bold text-[#141416] hover:bg-[#d8ff33] transition-colors cursor-pointer disabled:opacity-60"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>{signingIn ? 'Opening Google Sign-In…' : 'Sign In with Google'}</span>
            </button>
          )}

          <p className="text-[11px] text-zinc-500 leading-relaxed">
            Your login and device are automatically excluded from all visitor statistics as soon as you sign in.
          </p>
        </div>
      </div>
    );
  }

  // --- Authenticated Admin Dashboard ---
  return (
    <div className="min-h-screen bg-[#141416] text-zinc-100">
      {/* Top Admin Header Bar */}
      <header className="sticky top-0 z-30 border-b border-zinc-800 bg-[#141416]/95 backdrop-blur-md">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="inline-flex items-center gap-1.5 border border-zinc-800 bg-[#1a1a1e] px-2.5 py-1.5 text-xs text-zinc-300 hover:border-[#CCFF00] hover:text-white cursor-pointer shrink-0"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Store</span>
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="font-display text-2xl font-black tracking-tight text-white">
                  <span className="text-[#CCFF00]">RFL</span> Admin
                </h1>
                <span className="inline-flex items-center gap-1 border border-emerald-600/50 bg-emerald-950/40 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                  <ShieldCheck className="h-3 w-3" />
                  {localExcluded ? 'This Device Excluded' : 'Tracking Active'}
                </span>
              </div>
              <p className="text-[11px] text-zinc-400 truncate">
                {user?.email}
                {lastRefreshed ? ` · Updated ${lastRefreshed.toLocaleTimeString('en-GB', {hour: '2-digit', minute: '2-digit'})}` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value as DateRange)}
              aria-label="Analytics date range"
              className="border border-zinc-800 bg-[#1a1a1e] px-3 py-1.5 text-xs text-zinc-200 focus:border-[#CCFF00] focus:outline-none"
            >
              <option value="7d">Last 7 Days</option>
              <option value="30d">Last 30 Days</option>
              <option value="all">All Loaded Events</option>
            </select>
            <button
              type="button"
              onClick={() => void loadAdminData(false)}
              disabled={loadingData}
              className="inline-flex items-center gap-1.5 border border-zinc-800 bg-[#1a1a1e] px-3 py-1.5 text-xs font-semibold text-zinc-200 hover:border-[#CCFF00] hover:text-[#CCFF00] cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingData ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 border border-zinc-800 bg-[#1a1a1e] px-3 py-1.5 text-xs font-semibold text-zinc-300 hover:border-red-500/70 hover:text-red-300 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {statusNotice && (
          <div className="border border-[#CCFF00]/50 bg-[#CCFF00]/10 px-4 py-2.5 text-xs font-medium text-[#CCFF00] flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{statusNotice}</span>
          </div>
        )}

        {dataError && (
          <div className="border border-red-500/50 bg-red-950/30 px-4 py-3 text-xs text-red-300 break-words">
            {dataError}
          </div>
        )}

        {/* KPI Strip */}
        <section className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            {label: 'Unique Visitors', value: stats.uniqueVisitors, sub: `${stats.newVisitors} new`, icon: Users, accent: true},
            {label: 'Visits / Sessions', value: stats.sessions, sub: `${dateRange === 'all' ? 'All time' : `Last ${dateRange}`}`, icon: Activity},
            {label: 'Page Views', value: stats.pageViews, sub: `${stats.sessions ? (stats.pageViews / stats.sessions).toFixed(1) : '0'} / visit`, icon: Eye},
            {label: 'Product Views', value: stats.productViews, sub: `${stats.productList.length} items seen`, icon: TrendingUp},
            {label: 'Add to Bag', value: stats.bagAdds, sub: `${stats.orderInquiries} orders logged`, icon: ShoppingBag},
            {label: 'SMS Clicks', value: stats.smsClicks, sub: `${stats.conversionRate}% intent rate`, icon: MessageSquare, accent: stats.smsClicks > 0},
          ].map((kpi) => {
            const Icon = kpi.icon;
            return (
              <div key={kpi.label} className="border border-zinc-800 bg-[#1a1a1e] p-4 flex flex-col justify-between gap-2">
                <div className="flex items-center justify-between text-zinc-400">
                  <span className="text-[11px] font-medium uppercase tracking-wider">{kpi.label}</span>
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                </div>
                <p className={`font-mono text-2xl sm:text-3xl font-bold tabular-nums ${kpi.accent ? 'text-[#CCFF00]' : 'text-white'}`}>
                  {kpi.value}
                </p>
                <p className="text-[11px] text-zinc-500">{kpi.sub}</p>
              </div>
            );
          })}
        </section>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 border border-zinc-800 bg-[#1a1a1e] p-1.5">
          {(
            [
              {id: 'overview', label: 'Overview'},
              {id: 'pages', label: 'Pages & Products'},
              {id: 'todos', label: `To-Do & Ideas (${openTodoCount})`},
              {id: 'feed', label: `Live Feed (${filteredEvents.length})`},
              {id: 'exclusion', label: `Device Exclusion (${excludedIds.length})`},
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === item.id ? 'bg-[#CCFF00] text-[#141416]' : 'text-zinc-300 hover:text-white hover:bg-zinc-800/60'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Empty State Notice */}
        {filteredEvents.length === 0 && (tab === 'overview' || tab === 'pages' || tab === 'feed') && !loadingData && (
          <div className="border border-zinc-800 bg-[#1a1a1e] p-8 space-y-2">
            <h2 className="font-display text-2xl font-bold text-white">No public visitor traffic recorded yet</h2>
            <p className="text-sm text-zinc-400 leading-relaxed max-w-2xl">
              Your own admin login and excluded phone visits are filtered out automatically, so these numbers will fill up as real shoppers visit{' '}
              <span className="text-zinc-200 font-mono">repsforless.co.uk</span> and browse products, add to bag, or tap Text to Order.
              {excludedEventMatches.length > 0 && (
                <span className="block mt-2 text-emerald-300 text-xs">
                  ✓ {excludedEventMatches.length} event(s) from your excluded device(s) are currently hidden from stats.
                </span>
              )}
            </p>
          </div>
        )}

        {/* TAB 1: OVERVIEW */}
        {tab === 'overview' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Daily Traffic Chart */}
              <div className="lg:col-span-8 border border-zinc-800 bg-[#1a1a1e] p-5">
                <div className="flex items-center justify-between gap-3 mb-4">
                  <div>
                    <h2 className="font-display text-2xl font-bold text-white">Site Traffic Over Time</h2>
                    <p className="text-xs text-zinc-400">Daily page views, product views, and unique visitors (excluding your devices)</p>
                  </div>
                </div>
                <div className="h-[260px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={stats.dailySeries} margin={{top: 8, right: 12, left: -16, bottom: 0}}>
                      <CartesianGrid stroke="#27272a" strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="label" tick={{fill: '#a1a1aa', fontSize: 11}} axisLine={{stroke: '#27272a'}} tickLine={false} />
                      <YAxis allowDecimals={false} tick={{fill: '#a1a1aa', fontSize: 11}} axisLine={false} tickLine={false} />
                      <Tooltip
                        contentStyle={{backgroundColor: '#141416', border: '1px solid #3f3f46', fontSize: '12px', color: '#f4f4f5'}}
                      />
                      <Area type="monotone" dataKey="pageViews" name="Page Views" stroke="#CCFF00" fill="#CCFF00" fillOpacity={0.14} strokeWidth={2} />
                      <Area type="monotone" dataKey="productViews" name="Product Views" stroke="#38bdf8" fill="#38bdf8" fillOpacity={0.1} strokeWidth={2} />
                      <Area type="monotone" dataKey="visitors" name="Unique Visitors" stroke="#f4f4f5" fill="#f4f4f5" fillOpacity={0.05} strokeWidth={1.5} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Traffic Sources & Devices */}
              <div className="lg:col-span-4 space-y-6">
                <div className="border border-zinc-800 bg-[#1a1a1e] p-5">
                  <h2 className="font-display text-2xl font-bold text-white mb-1">Traffic Sources</h2>
                  <p className="text-xs text-zinc-400 mb-4">Where your visits come from</p>
                  {stats.sourceList.length === 0 ? (
                    <p className="text-xs text-zinc-500 py-6 text-center">Waiting for first visits…</p>
                  ) : (
                    <div className="h-[170px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={stats.sourceList.slice(0, 6)} layout="vertical" margin={{top: 0, right: 16, left: 4, bottom: 0}}>
                          <XAxis type="number" allowDecimals={false} hide />
                          <YAxis type="category" dataKey="name" width={100} tick={{fill: '#d4d4d8', fontSize: 11}} axisLine={false} tickLine={false} />
                          <Tooltip contentStyle={{backgroundColor: '#141416', border: '1px solid #3f3f46', fontSize: '12px', color: '#f4f4f5'}} />
                          <Bar dataKey="count" name="Visits" fill="#CCFF00" radius={[0, 2, 2, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>

                <div className="border border-zinc-800 bg-[#1a1a1e] p-5 space-y-3">
                  <h3 className="text-sm font-semibold uppercase tracking-wider text-zinc-300">Device Split</h3>
                  {stats.deviceList.map((dev) => {
                    const Icon = dev.name === 'Mobile' ? Smartphone : dev.name === 'Tablet' ? Tablet : Monitor;
                    return (
                      <div key={dev.name} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="inline-flex items-center gap-1.5 text-zinc-200">
                            <Icon className="h-3.5 w-3.5 text-[#CCFF00]" />
                            {dev.name}
                          </span>
                          <span className="font-mono text-zinc-400 tabular-nums">
                            {dev.count} ({dev.pct}%)
                          </span>
                        </div>
                        <div className="h-1.5 w-full bg-zinc-800">
                          <div className="h-full bg-[#CCFF00]" style={{width: `${dev.pct}%`}} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Quick "What's Working Best" Summary */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="border border-zinc-800 bg-[#1a1a1e] p-5 space-y-1">
                <p className="text-[11px] uppercase tracking-wider text-[#CCFF00] font-semibold">Best Performing Page</p>
                <p className="font-display text-2xl font-bold text-white">
                  {insights.topPage ? insights.topPage.label : 'No data yet'}
                </p>
                <p className="text-xs text-zinc-400">
                  {insights.topPage
                    ? `${insights.topPage.views} views · ${insights.topPage.share}% of traffic · ${insights.topPage.intent} order clicks`
                    : 'Will highlight your #1 traffic page automatically'}
                </p>
              </div>
              <div className="border border-zinc-800 bg-[#1a1a1e] p-5 space-y-1">
                <p className="text-[11px] uppercase tracking-wider text-[#CCFF00] font-semibold">Top Traffic Channel</p>
                <p className="font-display text-2xl font-bold text-white">
                  {insights.topSource ? insights.topSource.name : 'No data yet'}
                </p>
                <p className="text-xs text-zinc-400">
                  {insights.topSource
                    ? `${insights.topSource.count} visits recorded`
                    : 'Tracks Google, Instagram, TikTok, Facebook, WhatsApp & Direct'}
                </p>
              </div>
              <div className="border border-zinc-800 bg-[#1a1a1e] p-5 space-y-1">
                <p className="text-[11px] uppercase tracking-wider text-[#CCFF00] font-semibold">Hottest Product</p>
                <p className="font-display text-2xl font-bold text-white truncate">
                  {insights.topProduct ? insights.topProduct.name : 'No data yet'}
                </p>
                <p className="text-xs text-zinc-400">
                  {insights.topProduct
                    ? `${insights.topProduct.views} views · ${insights.topProduct.bagAdds} bag adds · ${insights.topProduct.smsClicks} SMS clicks`
                    : 'Updates when shoppers click products'}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: PAGES & PRODUCTS */}
        {tab === 'pages' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Most Viewed Pages */}
            <div className="border border-zinc-800 bg-[#1a1a1e] overflow-hidden">
              <div className="px-5 py-4 border-b border-zinc-800">
                <h2 className="font-display text-2xl font-bold text-white">Most Viewed Pages</h2>
                <p className="text-xs text-zinc-400">Which pages pull the most visitors and clicks</p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-zinc-800 bg-[#141416] text-zinc-400 uppercase tracking-wider text-[10px]">
                    <tr>
                      <th className="px-4 py-3">Page</th>
                      <th className="px-3 py-3 text-right">Views</th>
                      <th className="px-3 py-3 text-right">Share</th>
                      <th className="px-3 py-3 text-right">Visitors</th>
                      <th className="px-4 py-3 text-right">Clicks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/80">
                    {stats.pageList.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-8 text-center text-zinc-500">
                          No page views recorded yet.
                        </td>
                      </tr>
                    ) : (
                      stats.pageList.map((row, idx) => (
                        <tr key={row.page} className="hover:bg-zinc-900/50">
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-[10px] text-zinc-500">#{idx + 1}</span>
                              <div>
                                <p className="font-semibold text-white">{row.label}</p>
                                <div className="mt-1 h-1 w-24 bg-zinc-800">
                                  <div className="h-full bg-[#CCFF00]" style={{width: `${Math.max(4, row.share)}%`}} />
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-3 text-right font-mono font-bold text-[#CCFF00] tabular-nums">{row.views}</td>
                          <td className="px-3 py-3 text-right font-mono text-zinc-300 tabular-nums">{row.share}%</td>
                          <td className="px-3 py-3 text-right font-mono text-zinc-300 tabular-nums">{row.visitors}</td>
                          <td className="px-4 py-3 text-right font-mono text-emerald-300 tabular-nums">{row.intent}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Most Viewed Products */}
            <div className="border border-zinc-800 bg-[#1a1a1e] overflow-hidden">
              <div className="px-5 py-4 border-b border-zinc-800">
                <h2 className="font-display text-2xl font-bold text-white">Most Viewed Products</h2>
                <p className="text-xs text-zinc-400">Ranked by views, add-to-bag, and SMS order clicks</p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-zinc-800 bg-[#141416] text-zinc-400 uppercase tracking-wider text-[10px]">
                    <tr>
                      <th className="px-4 py-3">Product</th>
                      <th className="px-3 py-3 text-right">Views</th>
                      <th className="px-3 py-3 text-right">Bag</th>
                      <th className="px-3 py-3 text-right">SMS</th>
                      <th className="px-4 py-3 text-right">Rate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/80">
                    {stats.productList.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-8 text-center text-zinc-500">
                          No product views recorded yet.
                        </td>
                      </tr>
                    ) : (
                      stats.productList.map((prod) => (
                        <tr key={prod.productId} className="hover:bg-zinc-900/50">
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2.5">
                              {prod.image && (
                                <img
                                  src={prod.image}
                                  alt={prod.name}
                                  referrerPolicy="no-referrer"
                                  className="h-9 w-12 object-cover border border-zinc-800 shrink-0"
                                />
                              )}
                              <div className="min-w-0">
                                <p className="font-semibold text-white truncate max-w-[170px]">{prod.name}</p>
                                <p className="text-[10px] uppercase tracking-wider text-zinc-500">{prod.category}</p>
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-3 text-right font-mono font-bold text-[#CCFF00] tabular-nums">{prod.views}</td>
                          <td className="px-3 py-3 text-right font-mono text-emerald-300 tabular-nums">{prod.bagAdds}</td>
                          <td className="px-3 py-3 text-right font-mono text-amber-300 tabular-nums">{prod.smsClicks}</td>
                          <td className="px-4 py-3 text-right font-mono text-zinc-200 tabular-nums">{prod.rate}%</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: TO-DO LIST & IMPROVEMENT IDEAS */}
        {tab === 'todos' && (
          <div className="space-y-6">
            {/* What's Working Best Digest */}
            <div className="border border-zinc-800 bg-[#1a1a1e] p-5">
              <div className="flex items-center gap-2 mb-3">
                <TrendingUp className="h-4 w-4 text-[#CCFF00]" />
                <h2 className="font-display text-2xl font-bold text-white">What&apos;s Working Best Right Now</h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                <div className="border border-zinc-800 bg-[#141416] p-4">
                  <p className="text-zinc-400 mb-1">Most Visited Page</p>
                  <p className="text-base font-bold text-white">{insights.topPage?.label || 'Collecting data…'}</p>
                  <p className="text-[#CCFF00] font-mono mt-1">
                    {insights.topPage ? `${insights.topPage.views} views · ${insights.topPage.intent} clicks` : 'Share link to start collecting'}
                  </p>
                </div>
                <div className="border border-zinc-800 bg-[#141416] p-4">
                  <p className="text-zinc-400 mb-1">Top Traffic Source</p>
                  <p className="text-base font-bold text-white">{insights.topSource?.name || 'Collecting data…'}</p>
                  <p className="text-[#CCFF00] font-mono mt-1">
                    {insights.topSource ? `${insights.topSource.count} visits` : 'Tracks social, Google & Direct'}
                  </p>
                </div>
                <div className="border border-zinc-800 bg-[#141416] p-4">
                  <p className="text-zinc-400 mb-1">Most Popular Item</p>
                  <p className="text-base font-bold text-white truncate">{insights.topProduct?.name || 'Collecting data…'}</p>
                  <p className="text-[#CCFF00] font-mono mt-1">
                    {insights.topProduct ? `${insights.topProduct.views} views · ${insights.topProduct.rate}% intent` : 'Updates on product taps'}
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Persistent Admin To-Do List */}
              <div className="lg:col-span-7 border border-zinc-800 bg-[#1a1a1e] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <CheckSquare className="h-4 w-4 text-[#CCFF00]" />
                    <h2 className="font-display text-2xl font-bold text-white">Your Growth To-Do List</h2>
                  </div>
                  <div className="flex items-center gap-1 border border-zinc-800 bg-[#141416] p-1">
                    {(['all', 'open', 'done'] as const).map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setTodoFilter(f)}
                        className={`px-2.5 py-1 text-[11px] font-semibold uppercase cursor-pointer ${
                          todoFilter === f ? 'bg-[#CCFF00] text-[#141416]' : 'text-zinc-400 hover:text-white'
                        }`}
                      >
                        {f}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Add New Task Form */}
                <form onSubmit={handleAddTodo} className="space-y-2.5 border border-zinc-800 bg-[#141416] p-3.5">
                  <input
                    type="text"
                    value={newTodoTitle}
                    onChange={(e) => setNewTodoTitle(e.target.value)}
                    placeholder="Add a next step (e.g., Film TikTok wrist roll of Bluesy)…"
                    maxLength={140}
                    className="w-full border border-zinc-700 bg-[#1a1a1e] px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-[#CCFF00] focus:outline-none"
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={newTodoCategory}
                      onChange={(e) => setNewTodoCategory(e.target.value as TodoCategory)}
                      className="border border-zinc-700 bg-[#1a1a1e] px-2.5 py-1.5 text-xs text-zinc-200 focus:border-[#CCFF00] focus:outline-none"
                    >
                      {TODO_CATEGORIES.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                    <select
                      value={newTodoPriority}
                      onChange={(e) => setNewTodoPriority(e.target.value as TodoPriority)}
                      className="border border-zinc-700 bg-[#1a1a1e] px-2.5 py-1.5 text-xs text-zinc-200 focus:border-[#CCFF00] focus:outline-none"
                    >
                      <option value="high">High Priority</option>
                      <option value="medium">Medium Priority</option>
                      <option value="low">Low Priority</option>
                    </select>
                    <button
                      type="submit"
                      disabled={savingTodo || !newTodoTitle.trim()}
                      className="ml-auto inline-flex items-center gap-1.5 bg-[#CCFF00] px-4 py-1.5 text-xs font-bold text-[#141416] hover:bg-[#d8ff33] cursor-pointer disabled:opacity-50"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add Task</span>
                    </button>
                  </div>
                </form>

                {/* Task List */}
                <div className="divide-y divide-zinc-800/80 border border-zinc-800 bg-[#141416]">
                  {visibleTodos.length === 0 ? (
                    <p className="p-6 text-center text-xs text-zinc-500">
                      No tasks yet. Add one above or click &ldquo;Add to To-Do&rdquo; on any idea on the right.
                    </p>
                  ) : (
                    visibleTodos.map((item) => (
                      <div key={item.id} className="p-3.5 flex items-start gap-3">
                        <button
                          type="button"
                          onClick={() => void handleToggleTodo(item)}
                          aria-label={item.status === 'done' ? 'Mark task open' : 'Mark task done'}
                          className="mt-0.5 text-[#CCFF00] cursor-pointer shrink-0"
                        >
                          {item.status === 'done' ? <CheckSquare className="h-4 w-4" /> : <Square className="h-4 w-4 text-zinc-500 hover:text-[#CCFF00]" />}
                        </button>
                        <div className="flex-1 min-w-0">
                          <p className={`text-sm font-medium leading-snug ${item.status === 'done' ? 'line-through text-zinc-500' : 'text-white'}`}>
                            {item.title}
                          </p>
                          {item.reason && <p className="text-[11px] text-zinc-400 mt-1 leading-relaxed">{item.reason}</p>}
                          <div className="flex items-center gap-2 mt-1.5 text-[10px] uppercase tracking-wider">
                            <span className="text-zinc-400">{item.category}</span>
                            <span className="text-zinc-600">·</span>
                            <span className={item.priority === 'high' ? 'text-amber-300' : item.priority === 'medium' ? 'text-sky-300' : 'text-zinc-400'}>
                              {item.priority}
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleDeleteTodo(item.id)}
                          aria-label="Delete task"
                          className="text-zinc-600 hover:text-red-400 cursor-pointer shrink-0"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Actionable Improvement Ideas */}
              <div className="lg:col-span-5 border border-zinc-800 bg-[#1a1a1e] p-5 space-y-4">
                <div className="flex items-center gap-2">
                  <Lightbulb className="h-4 w-4 text-[#CCFF00]" />
                  <h2 className="font-display text-2xl font-bold text-white">Ideas to Improve Next</h2>
                </div>
                <p className="text-xs text-zinc-400">
                  Generated from your live page performance, traffic sources, and top products. Save any idea straight to your checklist.
                </p>
                <div className="space-y-3">
                  {insights.ideas.map((idea) => {
                    const added = todos.some((t) => t.title.toLowerCase() === idea.title.toLowerCase());
                    return (
                      <div key={idea.id} className="border border-zinc-800 bg-[#141416] p-4 space-y-2">
                        <div className="flex items-center justify-between gap-2 text-[10px] uppercase tracking-wider">
                          <span className="text-zinc-400">{idea.category}</span>
                          <span className={idea.priority === 'high' ? 'text-[#CCFF00]' : 'text-sky-300'}>
                            {idea.priority} impact
                          </span>
                        </div>
                        <p className="text-sm font-semibold text-white leading-snug">{idea.title}</p>
                        <p className="text-xs text-zinc-400 leading-relaxed">{idea.reason}</p>
                        <button
                          type="button"
                          disabled={added || savingTodo}
                          onClick={() => void handleAddIdeaToTodo(idea)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold border transition-colors cursor-pointer ${
                            added
                              ? 'border-emerald-700/50 bg-emerald-950/30 text-emerald-300 cursor-default'
                              : 'border-[#CCFF00]/50 bg-[#1a1a1e] text-[#CCFF00] hover:bg-[#CCFF00] hover:text-[#141416]'
                          }`}
                        >
                          {added ? <Check className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
                          <span>{added ? 'Added to To-Do' : 'Add to To-Do'}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: LIVE ACTIVITY FEED */}
        {tab === 'feed' && (
          <div className="border border-zinc-800 bg-[#1a1a1e] overflow-hidden">
            <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl font-bold text-white">Recent Visitor Activity</h2>
                <p className="text-xs text-zinc-400">Latest 60 non-excluded actions across the store</p>
              </div>
            </div>
            <div className="divide-y divide-zinc-800/80">
              {filteredEvents.slice(0, 60).map((evt) => {
                const meta = EVENT_META[evt.type] || EVENT_META.page_view;
                return (
                  <div key={evt.id} className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <span className={`px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider border ${meta.color}`}>
                        {meta.label}
                      </span>
                      <span className="text-white font-medium">
                        {evt.productName ? evt.productName : PAGE_LABELS[evt.page] || evt.page}
                      </span>
                      {typeof evt.value === 'number' && evt.value > 0 && (
                        <span className="font-mono text-[#CCFF00]">£{evt.value}</span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 text-[11px] text-zinc-400 font-mono">
                      <span>{evt.source}</span>
                      <span>·</span>
                      <span>{evt.device}</span>
                      <span>·</span>
                      <span>{formatTimeAgo(evt.createdAt)}</span>
                    </div>
                  </div>
                );
              })}
              {filteredEvents.length === 0 && (
                <p className="p-8 text-center text-xs text-zinc-500">No visitor activity yet.</p>
              )}
            </div>
          </div>
        )}

        {/* TAB 5: DEVICE EXCLUSION */}
        {tab === 'exclusion' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 border border-zinc-800 bg-[#1a1a1e] p-5 space-y-5">
              <div>
                <h2 className="font-display text-2xl font-bold text-white mb-1">Exclude Your Phone &amp; Login</h2>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Signing into <span className="font-mono text-zinc-200">{ADMIN_EMAIL}</span> automatically excludes this browser forever and hides all past events from its device ID.
                </p>
              </div>

              <div className="border border-zinc-800 bg-[#141416] p-4 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-white">This Browser / Device</p>
                    <p className="font-mono text-[11px] text-zinc-400 mt-0.5 break-all">ID: {currentVisitorId}</p>
                  </div>
                  <button
                    type="button"
                    disabled={savingSettings}
                    onClick={() => void handleToggleExcludeCurrentDevice()}
                    className={`px-3.5 py-2 text-xs font-bold cursor-pointer shrink-0 ${
                      localExcluded
                        ? 'bg-emerald-500 text-[#141416] hover:bg-emerald-400'
                        : 'bg-[#CCFF00] text-[#141416] hover:bg-[#d8ff33]'
                    }`}
                  >
                    {localExcluded ? 'Excluded ✓' : 'Exclude This Device'}
                  </button>
                </div>
              </div>

              <div className="border border-zinc-800 bg-[#141416] p-4 space-y-2.5">
                <p className="text-xs font-semibold text-white">Exclude Another Device (e.g., Your Phone)</p>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Open this link once in your phone&apos;s browser (Samsung Browser or Safari). It silently marks your phone as excluded even when you&apos;re not signed in.
                </p>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={excludeLink}
                    className="flex-1 min-w-0 border border-zinc-700 bg-[#1a1a1e] px-3 py-2 font-mono text-[11px] text-zinc-200"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(excludeLink);
                      setCopiedLink(true);
                      setTimeout(() => setCopiedLink(false), 2000);
                    }}
                    className="inline-flex items-center gap-1.5 bg-[#CCFF00] px-3 py-2 text-xs font-bold text-[#141416] cursor-pointer shrink-0"
                  >
                    {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiedLink ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              </div>

              <div className="border border-zinc-800 bg-[#141416] p-4 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-white">Purge Stored Events From Excluded Devices</p>
                  <p className="text-[11px] text-zinc-400 mt-0.5">
                    {excludedEventMatches.length} hidden event(s) currently stored in Firestore
                  </p>
                </div>
                <button
                  type="button"
                  disabled={purging || excludedEventMatches.length === 0}
                  onClick={() => void handlePurgeExcludedEvents()}
                  className="inline-flex items-center gap-1.5 border border-red-500/50 bg-red-950/30 px-3 py-2 text-xs font-semibold text-red-300 hover:bg-red-900/40 cursor-pointer disabled:opacity-40 shrink-0"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{purging ? 'Deleting…' : 'Purge'}</span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-6 border border-zinc-800 bg-[#1a1a1e] p-5 space-y-4">
              <h3 className="font-display text-2xl font-bold text-white">Excluded Device IDs ({excludedIds.length}/50)</h3>
              <form onSubmit={handleAddManualExcludedId} className="flex gap-2">
                <input
                  type="text"
                  value={manualExcludeId}
                  onChange={(e) => setManualExcludeId(e.target.value)}
                  placeholder="Manually add visitor ID (v_...)"
                  className="flex-1 min-w-0 border border-zinc-700 bg-[#141416] px-3 py-2 font-mono text-xs text-white placeholder:text-zinc-500 focus:border-[#CCFF00] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="bg-[#CCFF00] px-4 py-2 text-xs font-bold text-[#141416] cursor-pointer shrink-0"
                >
                  Add
                </button>
              </form>

              <div className="divide-y divide-zinc-800 border border-zinc-800 bg-[#141416] max-h-52 overflow-y-auto">
                {excludedIds.length === 0 ? (
                  <p className="p-4 text-xs text-zinc-500">No excluded visitor IDs saved yet.</p>
                ) : (
                  excludedIds.map((id) => (
                    <div key={id} className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <span className="font-mono text-zinc-200 break-all">{id}</span>
                        {id === currentVisitorId && (
                          <span className="ml-2 text-[10px] uppercase tracking-wider text-emerald-300">This device</span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleRemoveExcludedId(id)}
                        className="text-zinc-500 hover:text-red-400 cursor-pointer shrink-0"
                        aria-label={`Remove ${id}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>

              <div className="space-y-2">
                <label htmlFor="exclude-notes" className="block text-xs font-medium text-zinc-400">
                  Device Notes
                </label>
                <textarea
                  id="exclude-notes"
                  rows={3}
                  maxLength={400}
                  value={excludedNotes}
                  onChange={(e) => setExcludedNotes(e.target.value)}
                  placeholder="e.g., My Samsung phone, home laptop"
                  className="w-full border border-zinc-700 bg-[#141416] px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-[#CCFF00] focus:outline-none"
                />
                <button
                  type="button"
                  disabled={savingSettings}
                  onClick={() => void handleSaveNotes()}
                  className="border border-zinc-700 bg-[#141416] px-4 py-2 text-xs font-semibold text-zinc-200 hover:border-[#CCFF00] hover:text-[#CCFF00] cursor-pointer"
                >
                  Save Notes
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
