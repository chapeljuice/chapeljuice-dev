import { TEMPORARY_FEATURES, type TemporaryFeatureId } from './config';
import { getActiveFeatures, getMsUntilNextLocalMidnight } from './schedule';

export interface TemporaryFeatureModule {
  /** Mounts the feature and returns a cleanup function to tear it down. */
  mount: () => () => void;
}

/**
 * Lazy-loaded feature modules keyed by ID.
 * Each effect chunk is only downloaded by the browser when its schedule is active.
 * TypeScript enforces that every ID in `TEMPORARY_FEATURE_IDS` has a loader here.
 */
const FEATURE_LOADERS: Record<TemporaryFeatureId, () => Promise<TemporaryFeatureModule>> = {
  snowflakes: () => import('./effects/snowflakes'),
};

export function initTemporaryFeatures(pathname: string = window.location.pathname): () => void {
  const mountedCleanups = new Map<TemporaryFeatureId, () => void>();
  const pendingLoads = new Set<TemporaryFeatureId>();
  let currentActiveIds = new Set<TemporaryFeatureId>();
  let midnightTimeoutId: number | undefined;
  let disposed = false;

  const evaluate = () => {
    if (disposed) {
      return;
    }

    currentActiveIds = new Set(
      getActiveFeatures(TEMPORARY_FEATURES, {
        pathname,
        date: new Date(),
        previewSearch: window.location.search,
      }).map((feature) => feature.id)
    );

    // Tear down features that are no longer active
    for (const [id, cleanup] of mountedCleanups.entries()) {
      if (!currentActiveIds.has(id)) {
        cleanup();
        mountedCleanups.delete(id);
      }
    }

    // Lazily load and mount newly active features
    for (const id of currentActiveIds) {
      if (mountedCleanups.has(id) || pendingLoads.has(id)) {
        continue;
      }

      pendingLoads.add(id);
      FEATURE_LOADERS[id]()
        .then((mod) => {
          pendingLoads.delete(id);
          if (disposed || !currentActiveIds.has(id) || mountedCleanups.has(id)) {
            return;
          }
          mountedCleanups.set(id, mod.mount());
        })
        .catch(() => {
          pendingLoads.delete(id);
        });
    }

    // Re-evaluate automatically after local midnight if the tab stays open across a date boundary
    midnightTimeoutId = window.setTimeout(evaluate, getMsUntilNextLocalMidnight());
  };

  evaluate();

  return () => {
    disposed = true;
    if (midnightTimeoutId !== undefined) {
      window.clearTimeout(midnightTimeoutId);
    }
    for (const cleanup of mountedCleanups.values()) {
      cleanup();
    }
    mountedCleanups.clear();
    pendingLoads.clear();
  };
}
