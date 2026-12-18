import type { TemporaryFeatureConfig } from './schedule';

export const TEMPORARY_FEATURE_IDS = ['snowflakes'] as const;
export type TemporaryFeatureId = (typeof TEMPORARY_FEATURE_IDS)[number];

/**
 * Central registry of temporary / seasonal UI features.
 *
 * How to add a new temporary feature:
 * 1. Add a unique ID to `TEMPORARY_FEATURE_IDS` above.
 * 2. Add a config entry to `TEMPORARY_FEATURES` below with its `schedule` and `pages`.
 *    - Annual recurring: `{ type: 'annual', start: { month: 12, day: 1 }, endExclusive: { month: 2, day: 1 } }`
 *    - One-time window:  `{ type: 'date-range', start: '2027-07-01', endExclusive: '2027-07-08' }`
 *    - Manual toggle:    `{ type: 'always' }` (toggle via `enabled: true | false`)
 * 3. Create a module exporting `mount(): () => void` under `./effects/` and register its
 *    lazy loader in `FEATURE_LOADERS` inside `./runner.ts`.
 *
 * Tip: Preview any feature or date in the browser via query params:
 * - `?previewFeature=snowflakes` (force-enable)
 * - `?previewFeature=none` (disable all temporary features)
 * - `?previewDate=2026-02-01` (simulate a specific date)
 */
export const TEMPORARY_FEATURES: readonly TemporaryFeatureConfig<TemporaryFeatureId>[] = [
  {
    id: 'snowflakes',
    name: 'Winter Snowflakes',
    description:
      'Falling snowflakes overlay on the home page from December 1 through January 31 annually.',
    enabled: true,
    pages: ['/'],
    schedule: {
      type: 'annual',
      start: { month: 12, day: 1 },
      endExclusive: { month: 2, day: 1 },
    },
  },
];
