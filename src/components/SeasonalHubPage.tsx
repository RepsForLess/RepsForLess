import {useMemo, useState} from 'react';
import {ArrowLeft, Search} from 'lucide-react';
import {BRAND_LOGO, CATALOG_PRODUCTS} from '../data/catalog';
import type {ActiveSeasonTheme} from '../data/seasonalCalendar';
import type {BagItem, PageRoute, ProductItem, SeasonId} from '../types/store';
import {ProductCard} from './CatalogSection';
import {SeasonalBackdrop} from './SeasonalBackdrop';

interface SeasonalHubPageProps {
  activeSeason: ActiveSeasonTheme;
  onNavigate: (route: PageRoute) => void;
  onOpenProduct: (product: ProductItem, initialWithBox?: boolean) => void;
  onQuickAdd: (item: BagItem) => void;
}

type TypeFilterId =
  | 'all'
  | 'for-her'
  | 'for-him'
  | 'gift-sets'
  | 'fragrances'
  | 'womens-rolex'
  | 'mens-watches'
  | 'smart-watches'
  | 'plated-jewellery'
  | 'holiday-gifts';

const TYPE_FILTERS: Array<{id: TypeFilterId; label: string}> = [
  {id: 'all', label: 'All Gifts'},
  {id: 'for-her', label: 'Gifts for Her'},
  {id: 'for-him', label: 'Gifts for Him'},
  {id: 'gift-sets', label: 'Gift Sets'},
  {id: 'fragrances', label: 'Fragrances'},
  {id: 'womens-rolex', label: "Women's Rolex"},
  {id: 'mens-watches', label: "Men's Watches"},
  {id: 'smart-watches', label: 'Smart Watches'},
  {id: 'plated-jewellery', label: '£10–£25 Jewellery'},
  {id: 'holiday-gifts', label: 'Holiday Picks'},
];

function isInActiveSeason(product: ProductItem, season: SeasonId): boolean {
  const isMensWatch =
    product.category === 'watches' &&
    product.gender !== 'womens' &&
    !product.smartWatch &&
    !product.giftSet;
  const isWomensWatch =
    product.category === 'watches' &&
    product.gender === 'womens' &&
    !product.smartWatch &&
    !product.giftSet;

  switch (season) {
    case 'valentines':
      if (isWomensWatch) return true;
      return Boolean(product.seasons?.includes('valentines') || product.valentine);
    case 'mothers-day':
      if (isWomensWatch) return true;
      if (product.gender === 'mens') return false;
      return Boolean(product.seasons?.includes('mothers-day'));
    case 'easter':
      return Boolean(product.seasons?.includes('easter'));
    case 'spring-bloom':
      return Boolean(
        product.seasons?.includes('easter') ||
          product.seasons?.includes('mothers-day') ||
          (product.category === 'jewellery' && !product.id.startsWith('holiday-mens'))
      );
    case 'fathers-day':
      if (isMensWatch) return true;
      return Boolean(product.seasons?.includes('fathers-day'));
    case 'summer-vibes':
      return Boolean(
        product.perfume ||
          product.smartWatch ||
          product.giftSet ||
          isWomensWatch ||
          isMensWatch ||
          product.price <= 25
      );
    case 'autumn-gold':
      return Boolean(
        product.perfume ||
          product.giftSet ||
          product.seasonalGeneric ||
          isMensWatch ||
          isWomensWatch
      );
    case 'halloween':
      return Boolean(
        product.id.includes('black-rainbow') ||
          product.id.includes('smoked-oud') ||
          product.id.includes('oud-wood') ||
          product.id.includes('berry-velvet') ||
          product.id.includes('gold-vanilla') ||
          product.id.includes('fireworks') ||
          product.id.includes('flask') ||
          product.id.includes('candle') ||
          product.smartWatch
      );
    case 'fireworks':
      return Boolean(
        product.seasons?.includes('fireworks') ||
          product.perfume ||
          product.giftSet ||
          product.smartWatch ||
          isMensWatch ||
          isWomensWatch
      );
    case 'christmas':
    case 'new-year':
    case 'winter-luxe':
    case 'all-seasons':
      return Boolean(
        isMensWatch ||
          isWomensWatch ||
          product.seasons?.length ||
          product.valentine ||
          product.category === 'watches' ||
          product.category === 'jewellery'
      );
    default:
      return false;
  }
}

function matchesTypeFilter(product: ProductItem, typeFilter: TypeFilterId): boolean {
  const isMensWatch =
    product.category === 'watches' &&
    product.gender !== 'womens' &&
    !product.smartWatch &&
    !product.giftSet;
  const isWomensWatch =
    product.category === 'watches' &&
    product.gender === 'womens' &&
    !product.smartWatch &&
    !product.giftSet;

  switch (typeFilter) {
    case 'all':
      return true;
    case 'for-her':
      return product.gender === 'womens' || product.gender === 'unisex';
    case 'for-him':
      return product.gender === 'mens' || isMensWatch || product.gender === 'unisex';
    case 'gift-sets':
      return Boolean(product.giftSet);
    case 'fragrances':
      return Boolean(product.perfume);
    case 'womens-rolex':
      return isWomensWatch;
    case 'mens-watches':
      return isMensWatch;
    case 'smart-watches':
      return Boolean(product.smartWatch);
    case 'plated-jewellery':
      return (
        product.category === 'jewellery' &&
        !product.perfume &&
        !product.id.startsWith('holiday-') &&
        product.price >= 10 &&
        product.price <= 25
      );
    case 'holiday-gifts':
      return Boolean(product.seasonalGeneric && product.id.startsWith('holiday-'));
    default:
      return true;
  }
}

export function SeasonalHubPage({
  activeSeason,
  onNavigate,
  onOpenProduct,
  onQuickAdd,
}: SeasonalHubPageProps) {
  const [typeFilter, setTypeFilter] = useState<TypeFilterId>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOrder, setSortOrder] = useState<'featured' | 'price-asc' | 'price-desc'>('featured');
  const activeTheme = activeSeason;

  const seasonItems = useMemo(
    () => CATALOG_PRODUCTS.filter((item) => isInActiveSeason(item, activeTheme.id)),
    [activeTheme.id]
  );

  const filteredProducts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const list = seasonItems.filter((item) => {
      if (!matchesTypeFilter(item, typeFilter)) return false;
      if (!query) return true;
      return (
        item.name.toLowerCase().includes(query) ||
        item.brand.toLowerCase().includes(query) ||
        item.detail.toLowerCase().includes(query) ||
        item.metaLine.toLowerCase().includes(query)
      );
    });

    if (sortOrder === 'price-asc') {
      return [...list].sort((a, b) => a.price - b.price);
    }
    if (sortOrder === 'price-desc') {
      return [...list].sort((a, b) => b.price - a.price);
    }
    return list;
  }, [seasonItems, typeFilter, searchQuery, sortOrder]);

  return (
    <section
      className={`relative z-10 border-b ${activeTheme.headerBorder} ${activeTheme.surfaceBg} transition-colors duration-500`}
    >
      {/* Page-Only Full-Screen Animation for the Active Season/Holiday */}
      <SeasonalBackdrop season={activeTheme.id} />

      {/* Dynamic Season/Holiday Title Bar (Updates Automatically With Theme & Animations) */}
      <div
        className={`relative z-10 border-b ${activeTheme.headerBorder} ${activeTheme.headerBg} transition-colors duration-500`}
      >
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-9 sm:py-11">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className={`inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 ${activeTheme.accentHoverText} transition-colors mb-4 cursor-pointer`}
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Home</span>
          </button>

          <p className={`text-xs font-semibold uppercase tracking-wider mb-2 ${activeTheme.accentText}`}>
            {activeTheme.eyebrow}
          </p>

          <div className="flex items-center gap-3.5 sm:gap-4">
            <img
              src={BRAND_LOGO}
              alt="RepsForLess Logo"
              className="h-14 w-14 sm:h-16 sm:w-16 shrink-0 object-contain drop-shadow-[0_4px_14px_rgba(0,0,0,0.65)]"
            />
            <h1
              className="font-display font-black tracking-tight text-white leading-[0.96]"
              style={{fontSize: 'clamp(2.25rem, 4.3vw, 3.85rem)', textWrap: 'balance'}}
            >
              {activeTheme.titlePrefix}
              <span className={activeTheme.accentText}>{activeTheme.titleAccent}</span>
            </h1>
          </div>
        </div>
      </div>

      <div className="relative z-10 mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
        {/* Compact Fragrance Bundle Offer */}
        {activeTheme.showFragranceDeal && (
          <div
            className={`border ${activeTheme.accentBorder} ${activeTheme.cardBg} backdrop-blur-sm px-5 py-3.5 mb-6 flex flex-col md:flex-row md:items-center justify-between gap-3 transition-colors duration-500`}
          >
            <p className="text-sm text-zinc-200 tabular-nums">
              <strong className={activeTheme.accentText}>100ml Fragrances:</strong> £25 each{' '}
              <span className="text-zinc-500 mx-1.5">·</span>
              <strong className="text-white">2 for £45</strong>{' '}
              <span className="text-zinc-500 mx-1.5">·</span>
              <strong className="text-white">5 for £100</strong>{' '}
              <span className="text-zinc-500 mx-1.5">·</span>
              <strong className="text-white">10 for £180</strong>
            </p>
            <button
              type="button"
              onClick={() => setTypeFilter('fragrances')}
              className={`${activeTheme.accentBg} ${activeTheme.accentHoverBg} px-4 py-2 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer`}
            >
              Shop Fragrances
            </button>
          </div>
        )}

        {/* Search & Sort */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div className="relative flex-1 max-w-md">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search wallets, socks, 3pc/4pc sets, perfumes, Rolex..."
              aria-label={`Search ${activeTheme.navLabel}`}
              className={`w-full border ${activeTheme.accentBorder} ${activeTheme.cardBg} pl-9 pr-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 ${activeTheme.accentFocusBorder} focus:outline-none transition-colors`}
            />
          </div>

          <div className="flex items-center gap-3">
            <span className="font-mono text-xs text-zinc-400 tabular-nums hidden sm:inline">
              {filteredProducts.length} items
            </span>
            <select
              value={sortOrder}
              onChange={(e) =>
                setSortOrder(e.target.value as 'featured' | 'price-asc' | 'price-desc')
              }
              aria-label={`Sort ${activeTheme.navLabel}`}
              className={`border ${activeTheme.accentBorder} ${activeTheme.cardBg} px-3 py-2 text-sm text-zinc-200 ${activeTheme.accentFocusBorder} focus:outline-none transition-colors`}
            >
              <option value="featured">Sort: Featured</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
            </select>
          </div>
        </div>

        {/* Clean Gift-Type Filters */}
        <div
          className={`flex flex-wrap items-center gap-1.5 border ${activeTheme.accentBorder} ${activeTheme.cardBg} p-1.5 mb-8 backdrop-blur-sm transition-colors duration-500`}
          role="tablist"
          aria-label="Filter gift types"
        >
          {TYPE_FILTERS.map((tab) => {
            const active = typeFilter === tab.id;
            const count = seasonItems.filter((item) => matchesTypeFilter(item, tab.id)).length;
            if (tab.id !== 'all' && count === 0) return null;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTypeFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                  active
                    ? activeTheme.accentBg
                    : 'text-zinc-300 hover:text-white hover:bg-zinc-800/70'
                }`}
              >
                {tab.label} ({count})
              </button>
            );
          })}
        </div>

        {/* 3-Column Product Grid */}
        {filteredProducts.length === 0 ? (
          <div className={`border ${activeTheme.accentBorder} ${activeTheme.cardBg} p-12 text-center`}>
            <p className="font-display text-2xl font-bold text-white mb-2">No matching items</p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setTypeFilter('all');
              }}
              className={`mt-3 ${activeTheme.accentBg} ${activeTheme.accentHoverBg} px-5 py-2.5 text-xs font-bold transition-colors cursor-pointer`}
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onOpenProduct={onOpenProduct}
                onQuickAdd={onQuickAdd}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
