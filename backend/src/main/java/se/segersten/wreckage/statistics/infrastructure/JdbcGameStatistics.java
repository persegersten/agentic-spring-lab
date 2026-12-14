package se.segersten.wreckage.statistics.infrastructure;

import java.time.OffsetDateTime;
import java.util.UUID;
import org.flywaydb.core.Flyway;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.support.TransactionTemplate;
import se.segersten.wreckage.statistics.application.GameStatistics;

@Repository
public class JdbcGameStatistics implements GameStatistics {
    private final java.util.concurrent.ConcurrentMap<UUID, Boolean> acknowledged = new java.util.concurrent.ConcurrentHashMap<>();
    private final JdbcTemplate jdbc;
    private final TransactionTemplate transactions;

    public JdbcGameStatistics(@Value("${wreckage.statistics.url:jdbc:h2:file:./data/statistics;DB_CLOSE_ON_EXIT=FALSE}") String url) {
        var datasource = new DriverManagerDataSource(url, "sa", "");
        Flyway.configure().dataSource(datasource).locations("classpath:db/statistics").load().migrate();
        jdbc = new JdbcTemplate(datasource);
        transactions = new TransactionTemplate(new DataSourceTransactionManager(datasource));
    }

    @Override public void record(UUID gameId, int playerCount, boolean finished) {
        Boolean known = acknowledged.get(gameId);
        if (known != null && (known || !finished)) return;
        transactions.executeWithoutResult(transaction -> {
            // One database lock protects first insert and updates across threads and store instances.
            jdbc.queryForObject("SELECT id FROM statistics_tracking WHERE id=1 FOR UPDATE", Integer.class);
            int existing = jdbc.queryForObject("SELECT COUNT(*) FROM game_milestone WHERE game_id=?", Integer.class, gameId);
            if (existing == 0) {
                jdbc.update("INSERT INTO game_milestone (game_id,player_count,finished) VALUES (?,?,?)", gameId, playerCount, finished);
            } else if (finished) {
                jdbc.update("UPDATE game_milestone SET finished=TRUE WHERE game_id=?", gameId);
            }
        });
        // Cache only successful durable acknowledgements. Repeated running ticks do no disk I/O;
        // failed writes remain retryable and finish always upgrades an acknowledged start.
        acknowledged.merge(gameId, finished, (previous, current) -> previous || current);
    }

    @Override public Snapshot read() { return snapshot(false); }

    @Override public Snapshot retrieveStatusPage() { return snapshot(true); }

    private Snapshot snapshot(boolean countCall) {
        return transactions.execute(transaction -> {
            var startedAt = jdbc.queryForObject("SELECT started_at FROM statistics_tracking WHERE id=1 FOR UPDATE", OffsetDateTime.class).toInstant();
            if (countCall) jdbc.update("UPDATE statistics_tracking SET status_page_calls=status_page_calls+1 WHERE id=1");
            long calls = jdbc.queryForObject("SELECT status_page_calls FROM statistics_tracking WHERE id=1", Long.class);
            var groups = jdbc.query("SELECT player_count, COUNT(*) AS started, SUM(CASE WHEN finished THEN 1 ELSE 0 END) AS finished FROM game_milestone GROUP BY player_count ORDER BY player_count",
                (row, index) -> new Group(row.getInt("player_count"), row.getLong("started"), row.getLong("finished")));
            return new Snapshot(startedAt, groups, calls);
        });
    }
}
