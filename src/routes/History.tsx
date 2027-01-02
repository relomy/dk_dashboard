import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import DataPage from "../components/DataPage";
import HistoryLoadError from "../components/HistoryLoadError";
import PageMessage from "../components/PageMessage";
import SnapshotNotReady from "../components/SnapshotNotReady";
import SnapshotOverview from "../components/SnapshotOverview";
import StatusPill from "../components/StatusPill";
import { useProfiles } from "../context/ProfileContext";
import { useHistorySnapshot } from "../hooks/useHistorySnapshot";
import { useHistoryTimeline } from "../hooks/useHistoryTimeline";
import { config } from "../lib/env";
import { sportKeyLabel } from "../lib/sport";
import { formatHistoryTimestampForUrl } from "../lib/time";

const sportList = (sports: string[]) =>
  sports.map(sportKeyLabel).join(", ") || "-";

const noSnapshotsText = (listed: number) =>
  listed === 0
    ? "No snapshots with contests yet."
    : "No snapshots match these filters.";

function History() {
  const navigate = useNavigate();
  const { activeProfile } = useProfiles();
  const { timestamp: timestampParam } = useParams();
  const [sportFilter, setSportFilter] = useState("all");
  const [stateFilter, setStateFilter] = useState("all");

  const {
    timestamp,
    manifestPath,
    manifestQuery,
    snapshotPath,
    snapshotOutcome,
    refetchSnapshot,
    snapshotNotFound,
  } = useHistorySnapshot(timestampParam);
  const timeline = useHistoryTimeline(!timestampParam);
  const availableSports = useMemo(() => {
    const values = new Set<string>();
    for (const item of timeline.snapshots) {
      for (const sport of item.sports_present) {
        values.add(sport);
      }
      for (const sport of Object.keys(item.sports_status ?? {})) {
        values.add(sport);
      }
    }
    return Array.from(values).sort();
  }, [timeline.snapshots]);
  const availableStates = useMemo(() => {
    const values = new Set<string>();
    for (const item of timeline.snapshots) {
      for (const state of Object.keys(item.state_counts ?? {})) {
        values.add(state);
      }
    }
    return Array.from(values).sort();
  }, [timeline.snapshots]);

  const filteredSnapshots = useMemo(() => {
    return timeline.snapshots.filter((item) => {
      if (sportFilter !== "all") {
        const inSportsPresent = item.sports_present.includes(sportFilter);
        const inStatus = Boolean(item.sports_status?.[sportFilter]);
        if (!inSportsPresent && !inStatus) {
          return false;
        }
      }

      if (stateFilter !== "all") {
        const count =
          item.state_counts?.[stateFilter as keyof typeof item.state_counts] ??
          0;
        if (!count) {
          return false;
        }
      }

      return true;
    });
  }, [timeline.snapshots, sportFilter, stateFilter]);

  if (!timestampParam) {
    if (config.useMock && config.mockSnapshotOnly) {
      return (
        <DataPage title="History">
          <p>History requires manifest files.</p>
        </DataPage>
      );
    }

    if (timeline.latest.isLoading || timeline.todayManifestQuery.isLoading) {
      return (
        <DataPage>
          <p className="text-muted-foreground">Loading history timeline...</p>
        </DataPage>
      );
    }

    if (timeline.latest.error || timeline.todayManifestQuery.error) {
      const message =
        timeline.latest.error instanceof Error
          ? timeline.latest.error.message
          : timeline.todayManifestQuery.error instanceof Error
            ? timeline.todayManifestQuery.error.message
            : "Unable to load timeline.";

      return (
        <DataPage title="History">
          <p className="rounded-lg bg-status-error/15 px-3 py-2 text-status-error">
            {message}
          </p>
        </DataPage>
      );
    }

    // The latest snapshot may hold only upcoming contests, which History does not list.
    const newest = timeline.snapshots[0]?.snapshot_at;

    return (
      <DataPage
        title="History"
        actions={
          <>
            {newest ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  void navigate(
                    `/history/${formatHistoryTimestampForUrl(newest)}`,
                  )
                }
              >
                Jump to latest
              </Button>
            ) : null}
            {timeline.yesterdayManifestPath ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void timeline.yesterdayManifestQuery.refetch()}
              >
                Load yesterday
              </Button>
            ) : null}
          </>
        }
      >
        <HistoryLoadError error={timeline.yesterdayManifestQuery.error} />

        <div className="flex flex-wrap gap-3">
          <div className="grid w-fit min-w-36 gap-1">
            <Label
              htmlFor="history-sport-filter"
              className="text-xs font-normal text-muted-foreground"
            >
              Sport filter
            </Label>
            <NativeSelect
              id="history-sport-filter"
              value={sportFilter}
              onChange={(event) => setSportFilter(event.target.value)}
            >
              <option value="all">All sports</option>
              {availableSports.map((sport) => (
                <option key={sport} value={sport}>
                  {sportKeyLabel(sport)}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="grid w-fit min-w-36 gap-1">
            <Label
              htmlFor="history-state-filter"
              className="text-xs font-normal text-muted-foreground"
            >
              State filter
            </Label>
            <NativeSelect
              id="history-state-filter"
              value={stateFilter}
              onChange={(event) => setStateFilter(event.target.value)}
            >
              <option value="all">All states</option>
              {availableStates.map((state) => (
                <option key={state} value={state}>
                  {state}
                </option>
              ))}
            </NativeSelect>
          </div>
        </div>

        {filteredSnapshots.length === 0 ? (
          <p className="text-muted-foreground">
            {noSnapshotsText(timeline.snapshots.length)}
          </p>
        ) : (
          <ul
            aria-label="Snapshots"
            className="card-surface divide-y overflow-hidden"
          >
            {filteredSnapshots.map((item) => (
              <li
                key={item.snapshot_at}
                className="relative flex flex-col gap-1 px-3 py-2.5 focus-within:bg-muted/50 hover:bg-muted/50"
              >
                <Link
                  to={`/history/${formatHistoryTimestampForUrl(item.snapshot_at)}`}
                  className="w-fit text-sm font-medium tabular-nums underline-offset-4 after:absolute after:inset-0 hover:underline focus-visible:underline"
                >
                  {new Date(item.snapshot_at).toLocaleString()}
                </Link>
                <p className="text-xs text-muted-foreground">
                  Sports: {sportList(item.sports_present)}
                </p>
                <ul
                  aria-label="Sport status"
                  className="flex flex-wrap gap-x-4 gap-y-1"
                >
                  {Object.entries(item.sports_status ?? {}).map(
                    ([sport, { status }]) => (
                      <li
                        key={`${item.snapshot_at}-${sport}`}
                        className="inline-flex items-center gap-1.5 text-xs"
                      >
                        {sportKeyLabel(sport)}: <StatusPill status={status} />
                      </li>
                    ),
                  )}
                </ul>
                <p className="text-xs text-muted-foreground tabular-nums">
                  Contest counts:{" "}
                  {Object.entries(item.contest_counts_by_sport ?? {})
                    .map(([sport, count]) => `${sportKeyLabel(sport)} ${count}`)
                    .join(", ") || "-"}
                </p>
              </li>
            ))}
          </ul>
        )}
      </DataPage>
    );
  }

  if (config.useMock && config.mockSnapshotOnly) {
    return (
      <DataPage title="History">
        <p>History requires manifest files.</p>
      </DataPage>
    );
  }

  if (manifestQuery.isLoading) {
    return <PageMessage title="History">Loading manifest...</PageMessage>;
  }

  if (manifestQuery.error) {
    const message =
      manifestQuery.error instanceof Error && manifestQuery.error.message
        ? manifestQuery.error.message
        : "Unable to load the manifest.";

    return (
      <PageMessage title="History" tone="error">
        {message}
      </PageMessage>
    );
  }

  if (snapshotNotFound) {
    return (
      <DataPage title="History">
        <p>Snapshot not found for {timestamp}.</p>
        <p className="text-xs break-all text-muted-foreground">
          Manifest checked: {manifestPath}
        </p>
      </DataPage>
    );
  }

  if (!snapshotPath && snapshotOutcome.kind === "loading") {
    return (
      <DataPage>
        <p className="text-muted-foreground">Snapshot not available.</p>
      </DataPage>
    );
  }

  if (snapshotOutcome.kind !== "ready") {
    return <SnapshotNotReady outcome={snapshotOutcome} title="History" />;
  }

  return (
    <DataPage
      title="History"
      actions={
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void refetchSnapshot()}
        >
          Refresh
        </Button>
      }
    >
      <SnapshotOverview
        snapshot={snapshotOutcome.snapshot}
        vipFilterMode="all"
        activeProfileRules={activeProfile.rules}
      />
    </DataPage>
  );
}

export default History;
