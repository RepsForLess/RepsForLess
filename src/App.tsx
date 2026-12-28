import {useCallback, useEffect, useMemo, useState} from 'react';
import {onAuthStateChanged} from 'firebase/auth';
import {AdminPage} from './components/AdminPage';
import {B2BSection} from './components/B2BSection';
import {BagDrawer} from './components/BagDrawer';
import {BrandRain} from './components/BrandRain';
import {CatalogSection} from './components/CatalogSection';
import {ErrorBoundary} from './components/ErrorBoundary';
import {Footer} from './components/Footer';
import {Header} from './components/Header';
import {Hero} from './components/Hero';
import {PageBanner} from './components/PageBanner';
import {ProductModal} from './components/ProductModal';
import {ReviewsAndContactSection} from './components/ReviewsAndContactSection';
import {ScratchCardsSection} from './components/ScratchCardsSection';
import {SeasonalHubPage} from './components/SeasonalHubPage';
import {getActiveBiweeklySeason} from './data/seasonalCalendar';
import {
  checkExcludeQueryFlag,
  setDeviceExcluded,
  trackAddToBag,
  trackPageView,
  trackProductView,
} from './lib/analyticsTracker';
import {auth, isVerifiedAdminUser, testConnection} from './lib/firebase';
import type {BagItem, CategoryId, PageRoute, ProductItem} from './types/store';

const BAG_STORAGE_KEY = 'repsforless_bag_v1';

const VALID_ROUTES = new Set<PageRoute>([
  'home',
  'trainers',
  'clothing',
  'watches-jewellery',
  'valentines',
  'belts',
  'b2b-watches',
  'scratch-cards',
  'reviews',
  'contact',
  'admin',
]);

function routeFromPath(pathname: string): PageRoute {
  const clean = pathname.replace(/^\/+|\/+$/g, '') as PageRoute;
  return VALID_ROUTES.has(clean) ? clean : 'home';
}

export default function App() {
  const [route, setRoute] = useState<PageRoute>(() => routeFromPath(window.location.pathname));
  const [homeCategory, setHomeCategory] = useState<CategoryId>('all');
  const [selectedProduct, setSelectedProduct] = useState<ProductItem | null>(null);
  const [modalWithBox, setModalWithBox] = useState(true);
  const [bagOpen, setBagOpen] = useState(false);
  const [promoCode, setPromoCode] = useState('');
  const [promoDiscount, setPromoDiscount] = useState(0);
  const [excludeBannerVisible, setExcludeBannerVisible] = useState(false);
  const [todayKey, setTodayKey] = useState(() => new Date().toDateString());

  useEffect(() => {
    const timer = window.setInterval(() => {
      const next = new Date().toDateString();
      setTodayKey((prev) => (prev === next ? prev : next));
    }, 30 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, []);

  const activeSeason = useMemo(() => getActiveBiweeklySeason(new Date()), [todayKey]);

  const [bagItems, setBagItems] = useState<BagItem[]>(() => {
    try {
      const saved = localStorage.getItem(BAG_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        return Array.isArray(parsed) ? parsed : [];
      }
    } catch {
      // Ignore malformed storage
    }
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem(BAG_STORAGE_KEY, JSON.stringify(bagItems));
    } catch {
      // Ignore storage quota issues
    }
  }, [bagItems]);

  useEffect(() => {
    void testConnection();
    const justExcluded = checkExcludeQueryFlag();
    if (justExcluded) {
      setExcludeBannerVisible(true);
      setTimeout(() => setExcludeBannerVisible(false), 4000);
    }
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      if (isVerifiedAdminUser(currentUser)) {
        setDeviceExcluded(true);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (route !== 'admin') {
      trackPageView(route);
    }
    const ROUTE_TITLES: Record<PageRoute, string> = {
      home: 'RepsForLess | UK Trainers, Streetwear, Watches & Designer Gifts',
      trainers: 'Trainers (£65) | RepsForLess',
      clothing: 'Streetwear Clothing | RepsForLess',
      'watches-jewellery': 'Watches & 925 Jewellery | RepsForLess',
      valentines: activeSeason.pageTitle,
      belts: 'Designer Belts | RepsForLess',
      'b2b-watches': 'B2B Wholesale Watches | RepsForLess',
      'scratch-cards': 'Scratch Cards | RepsForLess',
      reviews: 'Customer Reviews | RepsForLess',
      contact: 'Order & Contact | RepsForLess',
      admin: 'Admin | RepsForLess',
    };
    document.title = ROUTE_TITLES[route];
  }, [route, activeSeason.pageTitle]);

  useEffect(() => {
    const onPopState = () => {
      setRoute(routeFromPath(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((nextRoute: PageRoute) => {
    const targetPath = nextRoute === 'home' ? '/' : `/${nextRoute}`;
    if (window.location.pathname !== targetPath) {
      window.history.pushState(null, '', targetPath);
    }
    setRoute(nextRoute);
    window.scrollTo({top: 0, behavior: 'smooth'});
  }, []);

  function handleAddToBag(newItem: BagItem) {
    trackAddToBag(newItem, route);
    setBagItems((prev) => {
      const idx = prev.findIndex((item) => item.key === newItem.key);
      if (idx >= 0) {
        const updated = [...prev];
        updated[idx] = {
          ...updated[idx],
          quantity: updated[idx].quantity + newItem.quantity,
        };
        return updated;
      }
      return [...prev, newItem];
    });
    setBagOpen(true);
  }

  function handleUpdateQty(key: string, delta: number) {
    setBagItems((prev) =>
      prev
        .map((item) =>
          item.key === key ? {...item, quantity: item.quantity + delta} : item
        )
        .filter((item) => item.quantity > 0)
    );
  }

  function handleRemoveItem(key: string) {
    setBagItems((prev) => prev.filter((item) => item.key !== key));
  }

  function handleOpenProduct(product: ProductItem, initialWithBox = true) {
    trackProductView(product, route);
    setSelectedProduct(product);
    setModalWithBox(initialWithBox);
  }

  function handleApplyPromo(code: string, discountAmount: number) {
    setPromoCode(code);
    setPromoDiscount(discountAmount);
    setBagOpen(true);
  }

  const bagCount = bagItems.reduce((sum, item) => sum + item.quantity, 0);
  const bagSubtotal = bagItems.reduce(
    (sum, item) => sum + item.unitPrice * item.quantity,
    0
  );

  if (route === 'admin') {
    return (
      <ErrorBoundary>
        <AdminPage onNavigate={navigate} />
      </ErrorBoundary>
    );
  }

  const rainTheme: Exclude<PageRoute, 'admin'> =
    route === 'home' && homeCategory !== 'all'
      ? homeCategory === 'watches' || homeCategory === 'jewellery'
        ? 'watches-jewellery'
        : homeCategory
      : route;

  return (
    <div className="relative min-h-screen bg-[#141416] text-zinc-100 flex flex-col">
      {excludeBannerVisible && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 border border-[#CCFF00]/60 bg-[#141416]/95 px-4 py-2 text-xs font-medium text-[#CCFF00] shadow-xl">
          This device is now excluded from RepsForLess analytics.
        </div>
      )}
      {route !== 'valentines' && <BrandRain theme={rainTheme} />}

      <Header
        currentRoute={route}
        activeSeason={activeSeason}
        bagCount={bagCount}
        bagSubtotal={bagSubtotal}
        onNavigate={navigate}
        onOpenBag={() => setBagOpen(true)}
      />

      <main className="relative z-10 flex-1">
        {route === 'home' && (
          <>
            <Hero activeSeason={activeSeason} onNavigate={navigate} />
            <CatalogSection
              activeCategory={homeCategory}
              onSelectCategory={setHomeCategory}
              onNavigate={navigate}
              onOpenProduct={handleOpenProduct}
              onQuickAdd={handleAddToBag}
            />
            <B2BSection />
            <ScratchCardsSection onApplyPromo={handleApplyPromo} />
            <ReviewsAndContactSection />
          </>
        )}

        {route === 'trainers' && (
          <>
            <PageBanner route="trainers" onNavigate={navigate} />
            <CatalogSection
              activeCategory="trainers"
              showCategoryTabs={false}
              heading="All Trainers · £65"
              onOpenProduct={handleOpenProduct}
              onQuickAdd={handleAddToBag}
            />
          </>
        )}

        {route === 'clothing' && (
          <>
            <PageBanner route="clothing" onNavigate={navigate} />
            <CatalogSection
              activeCategory="clothing"
              showCategoryTabs={false}
              heading="Streetwear & Outerwear"
              onOpenProduct={handleOpenProduct}
              onQuickAdd={handleAddToBag}
            />
          </>
        )}

        {route === 'watches-jewellery' && (
          <>
            <PageBanner route="watches-jewellery" onNavigate={navigate} />
            <CatalogSection
              activeCategory="watches-jewellery"
              showCategoryTabs={false}
              heading="Timepieces & 925 Chains"
              onOpenProduct={handleOpenProduct}
              onQuickAdd={handleAddToBag}
            />
          </>
        )}

        {route === 'valentines' && (
          <SeasonalHubPage
            activeSeason={activeSeason}
            onNavigate={navigate}
            onOpenProduct={handleOpenProduct}
            onQuickAdd={handleAddToBag}
          />
        )}

        {route === 'belts' && (
          <>
            <PageBanner route="belts" onNavigate={navigate} />
            <CatalogSection
              activeCategory="belts"
              showCategoryTabs={false}
              heading="Designer Belts · 85–110cm"
              onOpenProduct={handleOpenProduct}
              onQuickAdd={handleAddToBag}
            />
          </>
        )}

        {route === 'b2b-watches' && (
          <>
            <PageBanner route="b2b-watches" onNavigate={navigate} />
            <B2BSection />
          </>
        )}

        {route === 'scratch-cards' && (
          <>
            <PageBanner route="scratch-cards" onNavigate={navigate} />
            <ScratchCardsSection onApplyPromo={handleApplyPromo} />
          </>
        )}

        {(route === 'reviews' || route === 'contact') && (
          <>
            <PageBanner route={route} onNavigate={navigate} />
            <ReviewsAndContactSection />
          </>
        )}
      </main>

      <Footer activeSeason={activeSeason} onNavigate={navigate} />

      <ProductModal
        key={`${selectedProduct?.id || 'closed'}-${modalWithBox}`}
        product={selectedProduct}
        initialWithBox={modalWithBox}
        onClose={() => setSelectedProduct(null)}
        onAddToBag={handleAddToBag}
      />

      <BagDrawer
        open={bagOpen}
        items={bagItems}
        promoCode={promoCode}
        promoDiscount={promoDiscount}
        onClose={() => setBagOpen(false)}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onClearBag={() => {
          setBagItems([]);
          setPromoCode('');
          setPromoDiscount(0);
        }}
      />
    </div>
  );
}
