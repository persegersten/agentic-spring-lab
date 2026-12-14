package se.segersten.wreckage.statistics.application;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** Retained lifecycle facts; gameplay and player details never cross this boundary. */
public interface GameStatistics {
    void record(UUID gameId, int playerCount, boolean finished);
    Snapshot read();
    /** Record one public page retrieval and return a snapshot including that call. */
    Snapshot retrieveStatusPage();
    record Group(int playerCount, long started, long finished) {}
    record Snapshot(Instant trackingStartedAt, List<Group> groups, long statusPageCalls) {
        public long started() { return groups.stream().mapToLong(Group::started).sum(); }
        public long finished() { return groups.stream().mapToLong(Group::finished).sum(); }
    }
}
