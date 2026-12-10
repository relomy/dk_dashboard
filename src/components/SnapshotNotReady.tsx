import PageMessage from "./PageMessage";
import type { SnapshotOutcome } from "../hooks/useSnapshot";
import { unsupportedSnapshotMessage } from "../lib/interpretedSnapshot";

type NotReadyOutcome = Exclude<SnapshotOutcome, { kind: "ready" }>;

/**
 * What a latest-snapshot route shows until its snapshot is ready: loading, a failed read, or an
 * unsupported version. The route narrows the outcome; this owns the rendering, titled with the route.
 */
function SnapshotNotReady({
  outcome,
  title,
}: {
  outcome: NotReadyOutcome;
  title: string;
}) {
  switch (outcome.kind) {
    case "loading":
      return <PageMessage title={title}>Loading snapshot...</PageMessage>;
    case "error":
      return (
        <PageMessage title={title} tone="error">
          {outcome.error.message || "Unable to load the snapshot."}
        </PageMessage>
      );
    case "unsupported":
      return (
        <PageMessage title={title}>
          {unsupportedSnapshotMessage(outcome.version)}
        </PageMessage>
      );
    default: {
      const unreachable: never = outcome;
      return unreachable;
    }
  }
}

export default SnapshotNotReady;
