import type { LiveModel } from "./liveModel";
import { VISIT_SETTLE_MS } from "./shiftsConfig";

/**
 * What counts as a visit: the first build, and the first after the tab returns to visible. Polls are not. A return
 * rides on the next build, since that is the data the User returns to; if none arrives within `VISIT_SETTLE_MS`
 * the current one is recorded as the visit.
 */
export function createVisits(
  record: (model: LiveModel, visit: boolean) => void,
) {
  let visible = true;
  let pending = true;
  let current: LiveModel | null = null;
  let recorded: LiveModel | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const take = (model: LiveModel) => {
    clearTimeout(timer);
    const visit = pending;
    pending = false;
    record(model, visit);
  };
  return {
    visible: () => visible,
    /** A build of the followed sport, or null while it has none. The same build again is ignored. */
    build(model: LiveModel | null) {
      current = model;
      if (!model || model === recorded) return;
      recorded = model;
      take(model);
    },
    /** True when this changed whether the tab is visible. */
    setVisible(next: boolean): boolean {
      if (next === visible) return false;
      visible = next;
      if (visible) {
        pending = true;
        clearTimeout(timer);
        timer = setTimeout(() => {
          if (pending && current) take(current);
        }, VISIT_SETTLE_MS);
      }
      return true;
    },
    stop() {
      clearTimeout(timer);
    },
  };
}
