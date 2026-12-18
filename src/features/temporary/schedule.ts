export interface MonthDay {
  /** 1-indexed month (1 = January, 12 = December) */
  month: number;
  /** Day of month (1-31) */
  day: number;
}

/**
 * Repeats every year from `start` (inclusive) until `endExclusive` (exclusive).
 * Automatically handles year-wrapping windows such as Dec 1 -> Feb 1.
 */
export interface AnnualSchedule {
  type: 'annual';
  start: MonthDay;
  endExclusive: MonthDay;
}

/**
 * Runs once from `start` (inclusive, YYYY-MM-DD local date)
 * until `endExclusive` (exclusive, YYYY-MM-DD local date).
 */
export interface DateRangeSchedule {
  type: 'date-range';
  start: string;
  endExclusive: string;
}

/**
 * Active whenever `enabled` is true (useful for manual temporary toggles).
 */
export interface AlwaysSchedule {
  type: 'always';
}

export type TemporaryFeatureSchedule =
  | AnnualSchedule
  | DateRangeSchedule
  | AlwaysSchedule;

export interface TemporaryFeatureConfig<TId extends string = string> {
  id: TId;
  name: string;
  description?: string;
  /** Set to false to immediately disable without removing the config. Defaults to true. */
  enabled?: boolean;
  schedule: TemporaryFeatureSchedule;
  /**
   * Route paths where this feature should run (e.g. ['/']).
   * Omit or leave empty to run on all pages.
   */
  pages?: readonly string[];
}

export interface PreviewOverrides {
  /** Explicit feature IDs forced active (ignores schedule), or 'none' to disable all. */
  forcedFeatureIds: string[] | 'none' | null;
  /** Optional local date override for testing schedules (e.g. ?previewDate=2026-02-01). */
  previewDate: Date | null;
}

export function normalizePath(path: string): string {
  const withoutQueryOrHash = path.split(/[?#]/)[0] ?? '/';
  let normalized = withoutQueryOrHash.trim();

  if (!normalized.startsWith('/')) {
    normalized = `/${normalized}`;
  }

  if (normalized === '/index.html') {
    return '/';
  }

  if (normalized.length > 1) {
    normalized = normalized.replace(/\/+$/, '');
  }

  return normalized || '/';
}

export function matchesFeaturePage(
  feature: Pick<TemporaryFeatureConfig, 'pages'>,
  pathname: string
): boolean {
  if (!feature.pages || feature.pages.length === 0) {
    return true;
  }

  const current = normalizePath(pathname);
  return feature.pages.some((page) => normalizePath(page) === current);
}

function isValidMonthDay({ month, day }: MonthDay): boolean {
  return (
    Number.isInteger(month) &&
    Number.isInteger(day) &&
    month >= 1 &&
    month <= 12 &&
    day >= 1 &&
    day <= 31
  );
}

function toMonthDayKey({ month, day }: MonthDay): number {
  return month * 100 + day;
}

function formatLocalYmd(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseLocalDateString(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(year, month - 1, day);

  if (
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month - 1 ||
    parsed.getDate() !== day
  ) {
    return null;
  }

  return parsed;
}

export function isScheduleActive(
  schedule: TemporaryFeatureSchedule,
  date: Date = new Date()
): boolean {
  switch (schedule.type) {
    case 'always':
      return true;

    case 'annual': {
      if (!isValidMonthDay(schedule.start) || !isValidMonthDay(schedule.endExclusive)) {
        return false;
      }

      const current = (date.getMonth() + 1) * 100 + date.getDate();
      const start = toMonthDayKey(schedule.start);
      const end = toMonthDayKey(schedule.endExclusive);

      if (start === end) {
        return false;
      }

      if (start < end) {
        return current >= start && current < end;
      }

      // Year-wrapping range (e.g., Dec 1 -> Feb 1)
      return current >= start || current < end;
    }

    case 'date-range': {
      const startDate = parseLocalDateString(schedule.start);
      const endDate = parseLocalDateString(schedule.endExclusive);
      if (!startDate || !endDate) {
        return false;
      }

      const current = formatLocalYmd(date);
      return current >= schedule.start && current < schedule.endExclusive;
    }
  }
}

export function parsePreviewParams(search: string): PreviewOverrides {
  if (!search) {
    return { forcedFeatureIds: null, previewDate: null };
  }

  const params = new URLSearchParams(search);
  const rawFeature = params.get('previewFeature')?.trim();
  const rawDate = params.get('previewDate')?.trim();

  let forcedFeatureIds: string[] | 'none' | null = null;
  if (rawFeature) {
    if (rawFeature.toLowerCase() === 'none') {
      forcedFeatureIds = 'none';
    } else {
      const ids = rawFeature
        .split(',')
        .map((id) => id.trim())
        .filter(Boolean);
      forcedFeatureIds = ids.length > 0 ? ids : null;
    }
  }

  const previewDate = rawDate ? parseLocalDateString(rawDate) : null;

  return { forcedFeatureIds, previewDate };
}

export function hasConfiguredFeaturesForPath<TId extends string>(
  features: readonly TemporaryFeatureConfig<TId>[],
  pathname: string
): boolean {
  return features.some(
    (feature) => feature.enabled !== false && matchesFeaturePage(feature, pathname)
  );
}

export interface ActiveFeaturesOptions {
  pathname: string;
  date?: Date;
  previewSearch?: string;
}

export function getActiveFeatures<TId extends string>(
  features: readonly TemporaryFeatureConfig<TId>[],
  options: ActiveFeaturesOptions
): TemporaryFeatureConfig<TId>[] {
  const { pathname, date = new Date(), previewSearch = '' } = options;
  const { forcedFeatureIds, previewDate } = parsePreviewParams(previewSearch);

  if (forcedFeatureIds === 'none') {
    return [];
  }

  const effectiveDate = previewDate ?? date;

  return features.filter((feature) => {
    if (feature.enabled === false) {
      return false;
    }

    if (!matchesFeaturePage(feature, pathname)) {
      return false;
    }

    if (Array.isArray(forcedFeatureIds) && forcedFeatureIds.includes(feature.id)) {
      return true;
    }

    return isScheduleActive(feature.schedule, effectiveDate);
  });
}

/**
 * Returns milliseconds until the next local midnight (plus a 1s buffer)
 * so long-lived tabs automatically turn features on/off on date boundaries.
 */
export function getMsUntilNextLocalMidnight(now: Date = new Date()): number {
  const nextMidnight = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
    0,
    0,
    1,
    0
  );
  return Math.max(1000, nextMidnight.getTime() - now.getTime());
}
