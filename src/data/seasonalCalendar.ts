import type {SeasonId} from '../types/store';

export interface ActiveSeasonTheme {
  id: SeasonId;
  navLabel: string;
  pageTitle: string;
  eyebrow: string;
  titlePrefix: string;
  titleAccent: string;
  accentText: string;
  accentHoverText: string;
  accentBg: string;
  accentHoverBg: string;
  accentBorder: string;
  accentFocusBorder: string;
  surfaceBg: string;
  headerBg: string;
  headerBorder: string;
  cardBg: string;
  showFragranceDeal: boolean;
  startDate: Date;
  endDate: Date;
}

const MS_PER_DAY = 86_400_000;

function stripTime(year: number, monthIndex: number, day: number): Date {
  return new Date(year, monthIndex, day, 0, 0, 0, 0);
}

function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days, 0, 0, 0, 0);
}

// Anonymous Gregorian Computus — exact Easter Sunday for any year
function getEasterSunday(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31); // 3=March, 4=April
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return stripTime(year, month - 1, day);
}

// UK Mother's Day (Mothering Sunday) = 3 weeks before Easter Sunday
function getUkMothersDay(year: number): Date {
  return addDays(getEasterSunday(year), -21);
}

// UK Father's Day = 3rd Sunday of June
function getUkFathersDay(year: number): Date {
  const june1 = stripTime(year, 5, 1);
  const firstSundayOffset = (7 - june1.getDay()) % 7;
  return addDays(june1, firstSundayOffset + 14);
}

function formatShortDate(date: Date): string {
  return date.toLocaleDateString('en-GB', {day: 'numeric', month: 'short'});
}

function buildYearWindows(year: number): ActiveSeasonTheme[] {
  const mothersDay = getUkMothersDay(year);
  const easterSunday = getEasterSunday(year);
  const fathersDay = getUkFathersDay(year);

  const feb14 = stripTime(year, 1, 14);
  const valentinesEnd = addDays(feb14, 2); // Feb 16

  const mothersEnd = addDays(mothersDay, 2); // Mother's Day + 2 days
  const easterEnd = addDays(easterSunday, 2); // Easter Sunday + 2 days

  // Give Father's Day ~4 weeks lead-up (or start right after spring bridge)
  const fathersStart = addDays(fathersDay, -28);
  const fathersEnd = addDays(fathersDay, 2); // Father's Day + 2 days

  const summerStart = addDays(fathersEnd, 1);
  const summerEnd = stripTime(year, 7, 31); // Aug 31

  const autumnStart = stripTime(year, 8, 1); // Sep 1
  const autumnEnd = stripTime(year, 9, 15); // Oct 15

  const halloweenStart = stripTime(year, 9, 16); // Oct 16
  const halloweenEnd = stripTime(year, 10, 2); // Nov 2 (2 days after Oct 31)

  const bonfireStart = stripTime(year, 10, 3); // Nov 3
  const bonfireEnd = stripTime(year, 10, 7); // Nov 7 (2 days after Nov 5)

  const christmasStart = stripTime(year, 10, 8); // Nov 8
  const christmasEnd = stripTime(year, 11, 27); // Dec 27 (2 days after Dec 25)

  const nyeStart = stripTime(year, 11, 28); // Dec 28
  const nyeEndNextYear = stripTime(year + 1, 0, 3); // Jan 3 (2 days after New Year's Day)

  const windows: ActiveSeasonTheme[] = [
    // Jan 1 - Jan 3 (tail of previous year's NYE & New Year's Day window)
    {
      id: 'new-year',
      navLabel: 'New Year & Fireworks',
      pageTitle: 'New Year & Fireworks | RepsForLess',
      eyebrow: `Ends ${formatShortDate(stripTime(year, 0, 3))} · New Year Celebration`,
      titlePrefix: 'New Year ',
      titleAccent: '& Fireworks',
      accentText: 'text-amber-300',
      accentHoverText: 'hover:text-amber-200',
      accentBg: 'bg-amber-400 text-[#141416]',
      accentHoverBg: 'hover:bg-amber-300',
      accentBorder: 'border-amber-500/35',
      accentFocusBorder: 'focus:border-amber-400',
      surfaceBg: 'bg-gradient-to-b from-amber-950/25 via-[#141416]/50 to-slate-950/40',
      headerBg: 'bg-gradient-to-r from-amber-950/40 via-[#141416]/75 to-sky-950/30',
      headerBorder: 'border-amber-500/30',
      cardBg: 'bg-[#1b1916]/88',
      showFragranceDeal: true,
      startDate: stripTime(year, 0, 1),
      endDate: stripTime(year, 0, 3),
    },
    // Jan 4 - Feb 16 (Valentine's Day + 2 days)
    {
      id: 'valentines',
      navLabel: "Valentine's Day",
      pageTitle: "Valentine's Day Gifts | RepsForLess",
      eyebrow: `14 Feb · Ends ${formatShortDate(valentinesEnd)}`,
      titlePrefix: "Valentine's ",
      titleAccent: 'Day',
      accentText: 'text-rose-300',
      accentHoverText: 'hover:text-rose-200',
      accentBg: 'bg-rose-500 text-white',
      accentHoverBg: 'hover:bg-rose-400',
      accentBorder: 'border-rose-500/35',
      accentFocusBorder: 'focus:border-rose-400',
      surfaceBg: 'bg-gradient-to-b from-rose-950/30 via-[#141416]/50 to-rose-950/20',
      headerBg: 'bg-gradient-to-r from-rose-950/50 via-[#141416]/75 to-pink-950/35',
      headerBorder: 'border-rose-500/35',
      cardBg: 'bg-[#1f161a]/88',
      showFragranceDeal: true,
      startDate: stripTime(year, 0, 4),
      endDate: valentinesEnd,
    },
    // Feb 17 - Mother's Day + 2 days
    {
      id: 'mothers-day',
      navLabel: "Mother's Day",
      pageTitle: "Mother's Day Gifts | RepsForLess",
      eyebrow: `${formatShortDate(mothersDay)} · Ends ${formatShortDate(mothersEnd)}`,
      titlePrefix: "Mother's ",
      titleAccent: 'Day',
      accentText: 'text-pink-300',
      accentHoverText: 'hover:text-pink-200',
      accentBg: 'bg-pink-500 text-white',
      accentHoverBg: 'hover:bg-pink-400',
      accentBorder: 'border-pink-500/35',
      accentFocusBorder: 'focus:border-pink-400',
      surfaceBg: 'bg-gradient-to-b from-pink-950/28 via-[#141416]/50 to-fuchsia-950/20',
      headerBg: 'bg-gradient-to-r from-pink-950/45 via-[#141416]/75 to-purple-950/35',
      headerBorder: 'border-pink-500/35',
      cardBg: 'bg-[#1e161d]/88',
      showFragranceDeal: true,
      startDate: addDays(valentinesEnd, 1),
      endDate: mothersEnd,
    },
    // Day after Mother's Day window - Easter Sunday + 2 days
    {
      id: 'easter',
      navLabel: 'Easter Gifts',
      pageTitle: 'Easter Gifts | RepsForLess',
      eyebrow: `${formatShortDate(easterSunday)} · Ends ${formatShortDate(easterEnd)}`,
      titlePrefix: 'Easter ',
      titleAccent: 'Edit',
      accentText: 'text-emerald-300',
      accentHoverText: 'hover:text-emerald-200',
      accentBg: 'bg-emerald-400 text-[#141416]',
      accentHoverBg: 'hover:bg-emerald-300',
      accentBorder: 'border-emerald-500/35',
      accentFocusBorder: 'focus:border-emerald-400',
      surfaceBg: 'bg-gradient-to-b from-emerald-950/26 via-[#141416]/50 to-teal-950/20',
      headerBg: 'bg-gradient-to-r from-emerald-950/45 via-[#141416]/75 to-amber-950/25',
      headerBorder: 'border-emerald-500/35',
      cardBg: 'bg-[#151d1a]/88',
      showFragranceDeal: false,
      startDate: addDays(mothersEnd, 1),
      endDate: easterEnd,
    },
    // Spring bridge (if gap exists before Father's Day lead-up)
    ...(addDays(easterEnd, 1).getTime() < fathersStart.getTime()
      ? [
          {
            id: 'spring-bloom' as SeasonId,
            navLabel: 'Spring Gifts',
            pageTitle: 'Spring Gifts | RepsForLess',
            eyebrow: `Until ${formatShortDate(addDays(fathersStart, -1))}`,
            titlePrefix: 'Spring ',
            titleAccent: 'Gifts',
            accentText: 'text-lime-300',
            accentHoverText: 'hover:text-lime-200',
            accentBg: 'bg-lime-400 text-[#141416]',
            accentHoverBg: 'hover:bg-lime-300',
            accentBorder: 'border-lime-400/35',
            accentFocusBorder: 'focus:border-lime-400',
            surfaceBg: 'bg-gradient-to-b from-lime-950/22 via-[#141416]/50 to-pink-950/15',
            headerBg: 'bg-gradient-to-r from-lime-950/38 via-[#141416]/75 to-pink-950/28',
            headerBorder: 'border-lime-400/30',
            cardBg: 'bg-[#181c16]/88',
            showFragranceDeal: true,
            startDate: addDays(easterEnd, 1),
            endDate: addDays(fathersStart, -1),
          },
        ]
      : []),
    // Father's Day (starts ~28 days before, finishes Father's Day + 2 days)
    {
      id: 'fathers-day',
      navLabel: "Father's Day",
      pageTitle: "Father's Day Gifts | RepsForLess",
      eyebrow: `${formatShortDate(fathersDay)} · Ends ${formatShortDate(fathersEnd)}`,
      titlePrefix: "Father's ",
      titleAccent: 'Day',
      accentText: 'text-amber-300',
      accentHoverText: 'hover:text-amber-200',
      accentBg: 'bg-amber-500 text-[#141416]',
      accentHoverBg: 'hover:bg-amber-400',
      accentBorder: 'border-amber-500/35',
      accentFocusBorder: 'focus:border-amber-400',
      surfaceBg: 'bg-gradient-to-b from-amber-950/26 via-[#141416]/55 to-slate-900/35',
      headerBg: 'bg-gradient-to-r from-amber-950/42 via-[#141416]/78 to-slate-900/45',
      headerBorder: 'border-amber-500/35',
      cardBg: 'bg-[#1c1915]/88',
      showFragranceDeal: true,
      startDate:
        addDays(easterEnd, 1).getTime() < fathersStart.getTime()
          ? fathersStart
          : addDays(easterEnd, 1),
      endDate: fathersEnd,
    },
    // Summer
    {
      id: 'summer-vibes',
      navLabel: 'Summer Edit',
      pageTitle: 'Summer Edit Gifts | RepsForLess',
      eyebrow: `Until ${formatShortDate(summerEnd)}`,
      titlePrefix: 'Summer ',
      titleAccent: 'Edit',
      accentText: 'text-yellow-300',
      accentHoverText: 'hover:text-yellow-200',
      accentBg: 'bg-yellow-400 text-[#141416]',
      accentHoverBg: 'hover:bg-yellow-300',
      accentBorder: 'border-yellow-400/35',
      accentFocusBorder: 'focus:border-yellow-400',
      surfaceBg: 'bg-gradient-to-b from-yellow-950/24 via-[#141416]/50 to-orange-950/20',
      headerBg: 'bg-gradient-to-r from-yellow-950/40 via-[#141416]/75 to-orange-950/32',
      headerBorder: 'border-yellow-400/35',
      cardBg: 'bg-[#1d1b15]/88',
      showFragranceDeal: true,
      startDate: summerStart,
      endDate: summerEnd,
    },
    // Autumn
    {
      id: 'autumn-gold',
      navLabel: 'Autumn Gold',
      pageTitle: 'Autumn Gold Gifts | RepsForLess',
      eyebrow: `Until ${formatShortDate(autumnEnd)}`,
      titlePrefix: 'Autumn ',
      titleAccent: 'Gold',
      accentText: 'text-orange-300',
      accentHoverText: 'hover:text-orange-200',
      accentBg: 'bg-orange-500 text-white',
      accentHoverBg: 'hover:bg-orange-400',
      accentBorder: 'border-orange-500/35',
      accentFocusBorder: 'focus:border-orange-400',
      surfaceBg: 'bg-gradient-to-b from-orange-950/28 via-[#141416]/52 to-amber-950/22',
      headerBg: 'bg-gradient-to-r from-orange-950/46 via-[#141416]/75 to-amber-950/36',
      headerBorder: 'border-orange-500/35',
      cardBg: 'bg-[#1d1714]/88',
      showFragranceDeal: true,
      startDate: autumnStart,
      endDate: autumnEnd,
    },
    // Halloween (finishes 2 days after Oct 31 = Nov 2)
    {
      id: 'halloween',
      navLabel: 'Halloween Edit',
      pageTitle: 'Halloween Edit Gifts | RepsForLess',
      eyebrow: `31 Oct · Ends ${formatShortDate(halloweenEnd)}`,
      titlePrefix: 'Halloween ',
      titleAccent: 'Edit',
      accentText: 'text-purple-300',
      accentHoverText: 'hover:text-purple-200',
      accentBg: 'bg-purple-500 text-white',
      accentHoverBg: 'hover:bg-purple-400',
      accentBorder: 'border-purple-500/40',
      accentFocusBorder: 'focus:border-purple-400',
      surfaceBg: 'bg-gradient-to-b from-purple-950/34 via-[#141416]/55 to-orange-950/22',
      headerBg: 'bg-gradient-to-r from-purple-950/52 via-[#141416]/78 to-orange-950/35',
      headerBorder: 'border-purple-500/40',
      cardBg: 'bg-[#1b1521]/88',
      showFragranceDeal: true,
      startDate: halloweenStart,
      endDate: halloweenEnd,
    },
    // Fireworks / Bonfire Night (finishes 2 days after Nov 5 = Nov 7)
    {
      id: 'fireworks',
      navLabel: 'Fireworks Night',
      pageTitle: 'Fireworks Night Gifts | RepsForLess',
      eyebrow: `5 Nov · Ends ${formatShortDate(bonfireEnd)}`,
      titlePrefix: 'Fireworks ',
      titleAccent: 'Night',
      accentText: 'text-orange-300',
      accentHoverText: 'hover:text-orange-200',
      accentBg: 'bg-orange-500 text-white',
      accentHoverBg: 'hover:bg-orange-400',
      accentBorder: 'border-orange-500/40',
      accentFocusBorder: 'focus:border-sky-400',
      surfaceBg: 'bg-gradient-to-b from-orange-950/26 via-[#141416]/52 to-sky-950/26',
      headerBg: 'bg-gradient-to-r from-orange-950/42 via-[#141416]/75 to-sky-950/38',
      headerBorder: 'border-orange-500/35',
      cardBg: 'bg-[#18171c]/88',
      showFragranceDeal: true,
      startDate: bonfireStart,
      endDate: bonfireEnd,
    },
    // Christmas (finishes 2 days after Dec 25 = Dec 27)
    {
      id: 'christmas',
      navLabel: 'Christmas Gifts',
      pageTitle: 'Christmas Gifts | RepsForLess',
      eyebrow: `25 Dec · Ends ${formatShortDate(christmasEnd)}`,
      titlePrefix: 'Christmas ',
      titleAccent: 'Edit',
      accentText: 'text-red-300',
      accentHoverText: 'hover:text-red-200',
      accentBg: 'bg-red-600 text-white',
      accentHoverBg: 'hover:bg-red-500',
      accentBorder: 'border-red-500/35',
      accentFocusBorder: 'focus:border-red-400',
      surfaceBg: 'bg-gradient-to-b from-red-950/30 via-[#141416]/50 to-emerald-950/22',
      headerBg: 'bg-gradient-to-r from-red-950/48 via-[#141416]/75 to-emerald-950/34',
      headerBorder: 'border-red-500/35',
      cardBg: 'bg-[#1d1517]/88',
      showFragranceDeal: true,
      startDate: christmasStart,
      endDate: christmasEnd,
    },
    // New Year's Eve & Fireworks (starts Dec 28, finishes Jan 3 next year)
    {
      id: 'fireworks',
      navLabel: "New Year's Eve",
      pageTitle: "New Year's Eve & Fireworks | RepsForLess",
      eyebrow: `31 Dec · Ends ${formatShortDate(nyeEndNextYear)}`,
      titlePrefix: "New Year's Eve ",
      titleAccent: '& Fireworks',
      accentText: 'text-amber-300',
      accentHoverText: 'hover:text-amber-200',
      accentBg: 'bg-amber-400 text-[#141416]',
      accentHoverBg: 'hover:bg-amber-300',
      accentBorder: 'border-amber-500/35',
      accentFocusBorder: 'focus:border-amber-400',
      surfaceBg: 'bg-gradient-to-b from-amber-950/26 via-[#141416]/52 to-sky-950/26',
      headerBg: 'bg-gradient-to-r from-amber-950/42 via-[#141416]/75 to-sky-950/36',
      headerBorder: 'border-amber-500/35',
      cardBg: 'bg-[#18181c]/88',
      showFragranceDeal: true,
      startDate: nyeStart,
      endDate: nyeEndNextYear,
    },
  ];

  return windows;
}

export function getActiveBiweeklySeason(date: Date = new Date()): ActiveSeasonTheme {
  const today = stripTime(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const windows = buildYearWindows(date.getFullYear());
  const match = windows.find(
    (w) => today >= w.startDate.getTime() && today <= w.endDate.getTime() + MS_PER_DAY - 1
  );
  return match || windows[windows.length - 1];
}
