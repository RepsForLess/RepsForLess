import type {SeasonId} from '../types/store';

export interface ActiveSeasonTheme {
  id: SeasonId;
  eyebrow: string;
  titlePrefix: string;
  titleAccent: string;
  accentText: string;
  accentBg: string;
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
      id: 'fireworks',
      eyebrow: `Ends ${formatShortDate(stripTime(year, 0, 3))} · New Year Celebration`,
      titlePrefix: 'New Year ',
      titleAccent: '& Fireworks',
      accentText: 'text-amber-300',
      accentBg: 'bg-amber-500 text-[#141416]',
      showFragranceDeal: true,
      startDate: stripTime(year, 0, 1),
      endDate: stripTime(year, 0, 3),
    },
    // Jan 4 - Feb 16 (Valentine's Day + 2 days)
    {
      id: 'valentines',
      eyebrow: `14 Feb · Ends ${formatShortDate(valentinesEnd)}`,
      titlePrefix: "Valentine's ",
      titleAccent: 'Day',
      accentText: 'text-rose-300',
      accentBg: 'bg-rose-500 text-white',
      showFragranceDeal: true,
      startDate: stripTime(year, 0, 4),
      endDate: valentinesEnd,
    },
    // Feb 17 - Mother's Day + 2 days
    {
      id: 'mothers-day',
      eyebrow: `${formatShortDate(mothersDay)} · Ends ${formatShortDate(mothersEnd)}`,
      titlePrefix: "Mother's ",
      titleAccent: 'Day',
      accentText: 'text-pink-300',
      accentBg: 'bg-pink-500 text-white',
      showFragranceDeal: true,
      startDate: addDays(valentinesEnd, 1),
      endDate: mothersEnd,
    },
    // Day after Mother's Day window - Easter Sunday + 2 days
    {
      id: 'easter',
      eyebrow: `${formatShortDate(easterSunday)} · Ends ${formatShortDate(easterEnd)}`,
      titlePrefix: 'Easter ',
      titleAccent: 'Edit',
      accentText: 'text-emerald-300',
      accentBg: 'bg-emerald-500 text-[#141416]',
      showFragranceDeal: false,
      startDate: addDays(mothersEnd, 1),
      endDate: easterEnd,
    },
    // Spring bridge (if gap exists before Father's Day lead-up)
    ...(addDays(easterEnd, 1).getTime() < fathersStart.getTime()
      ? [
          {
            id: 'spring-bloom' as SeasonId,
            eyebrow: `Until ${formatShortDate(addDays(fathersStart, -1))}`,
            titlePrefix: 'Spring ',
            titleAccent: 'Gifts',
            accentText: 'text-lime-300',
            accentBg: 'bg-lime-400 text-[#141416]',
            showFragranceDeal: true,
            startDate: addDays(easterEnd, 1),
            endDate: addDays(fathersStart, -1),
          },
        ]
      : []),
    // Father's Day (starts ~28 days before, finishes Father's Day + 2 days)
    {
      id: 'fathers-day',
      eyebrow: `${formatShortDate(fathersDay)} · Ends ${formatShortDate(fathersEnd)}`,
      titlePrefix: "Father's ",
      titleAccent: 'Day',
      accentText: 'text-amber-300',
      accentBg: 'bg-amber-500 text-[#141416]',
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
      eyebrow: `Until ${formatShortDate(summerEnd)}`,
      titlePrefix: 'Summer ',
      titleAccent: 'Edit',
      accentText: 'text-yellow-300',
      accentBg: 'bg-yellow-400 text-[#141416]',
      showFragranceDeal: true,
      startDate: summerStart,
      endDate: summerEnd,
    },
    // Autumn
    {
      id: 'autumn-gold',
      eyebrow: `Until ${formatShortDate(autumnEnd)}`,
      titlePrefix: 'Autumn ',
      titleAccent: 'Gold',
      accentText: 'text-orange-300',
      accentBg: 'bg-orange-500 text-white',
      showFragranceDeal: true,
      startDate: autumnStart,
      endDate: autumnEnd,
    },
    // Halloween (finishes 2 days after Oct 31 = Nov 2)
    {
      id: 'halloween',
      eyebrow: `31 Oct · Ends ${formatShortDate(halloweenEnd)}`,
      titlePrefix: 'Halloween ',
      titleAccent: 'Edit',
      accentText: 'text-purple-300',
      accentBg: 'bg-purple-500 text-white',
      showFragranceDeal: true,
      startDate: halloweenStart,
      endDate: halloweenEnd,
    },
    // Fireworks / Bonfire Night (finishes 2 days after Nov 5 = Nov 7)
    {
      id: 'fireworks',
      eyebrow: `5 Nov · Ends ${formatShortDate(bonfireEnd)}`,
      titlePrefix: 'Fireworks ',
      titleAccent: 'Night',
      accentText: 'text-orange-300',
      accentBg: 'bg-orange-500 text-white',
      showFragranceDeal: true,
      startDate: bonfireStart,
      endDate: bonfireEnd,
    },
    // Christmas (finishes 2 days after Dec 25 = Dec 27)
    {
      id: 'christmas',
      eyebrow: `25 Dec · Ends ${formatShortDate(christmasEnd)}`,
      titlePrefix: 'Christmas ',
      titleAccent: 'Edit',
      accentText: 'text-red-300',
      accentBg: 'bg-red-600 text-white',
      showFragranceDeal: true,
      startDate: christmasStart,
      endDate: christmasEnd,
    },
    // New Year's Eve & Fireworks (starts Dec 28, finishes Jan 3 next year)
    {
      id: 'fireworks',
      eyebrow: `31 Dec · Ends ${formatShortDate(nyeEndNextYear)}`,
      titlePrefix: "New Year's Eve ",
      titleAccent: '& Fireworks',
      accentText: 'text-amber-300',
      accentBg: 'bg-amber-500 text-[#141416]',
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
