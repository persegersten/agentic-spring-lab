package se.segersten.wreckage.statistics;

import java.util.UUID;
import java.util.concurrent.Executors;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import se.segersten.wreckage.game.application.GameService;
import se.segersten.wreckage.game.domain.GameConfiguration;
import se.segersten.wreckage.game.domain.GameRepository;
import se.segersten.wreckage.game.domain.GameStatus;
import se.segersten.wreckage.statistics.application.GameStatistics;
import se.segersten.wreckage.statistics.application.StatisticsInitialization;
import se.segersten.wreckage.statistics.infrastructure.JdbcGameStatistics;
import static org.assertj.core.api.Assertions.*;

@SpringBootTest(properties = {"wreckage.statistics.url=jdbc:h2:mem:statistics-integration;DB_CLOSE_DELAY=-1", "wreckage.scheduling.enabled=false", "spring.datasource.url=jdbc:h2:mem:statistics-games;MODE=PostgreSQL;DB_CLOSE_DELAY=-1;DATABASE_TO_LOWER=TRUE", "spring.jpa.open-in-view=false"})
class GameStatisticsIntegrationTest {
    @Autowired GameService service;
    @Autowired GameRepository games;
    @Autowired GameStatistics statistics;
    @Autowired PlatformTransactionManager manager;

    @Test void independentStatisticsStoresSerializeConcurrentPageCallsWithoutChangingGameTotals() throws Exception {
        String url = "jdbc:h2:mem:page-calls-" + UUID.randomUUID() + ";DB_CLOSE_DELAY=-1";
        var first = new JdbcGameStatistics(url);
        var second = new JdbcGameStatistics(url);
        first.record(UUID.randomUUID(), 2, true);
        var before = first.read();
        try (var executor = Executors.newFixedThreadPool(8)) {
            var requests = IntStream.range(0, 40).mapToObj(index -> executor.submit(() ->
                (index % 2 == 0 ? first : second).retrieveStatusPage().statusPageCalls())).toList();
            var counts = new java.util.ArrayList<Long>();
            for (var request : requests) counts.add(request.get());
            assertThat(counts).containsExactlyInAnyOrderElementsOf(java.util.stream.LongStream.rangeClosed(1, 40).boxed().toList());
        }
        var reopened = new JdbcGameStatistics(url).read();
        assertThat(reopened.statusPageCalls()).isEqualTo(40);
        assertThat(reopened.groups()).isEqualTo(before.groups());
        assertThat(reopened.trackingStartedAt()).isEqualTo(before.trackingStartedAt());
    }

    @Test void onlyCommittedStartsCountActualHumansAndBotsOnce() {
        var before = statistics.read();
        var hosted = service.createHostedGame(new GameConfiguration(6, 300, 5, 120));
        var id = hosted.game().getId();
        var host = service.addPlayer(id, "Host", hosted.hostToken());
        assertThatThrownBy(() -> service.startGame(id, hosted.hostToken())).isInstanceOf(IllegalStateException.class);
        assertThat(statistics.read().started()).isEqualTo(before.started());
        service.addBot(id, host.player().getId(), host.token());
        new TransactionTemplate(manager).executeWithoutResult(tx -> {
            service.startGame(id, hosted.hostToken());
            tx.setRollbackOnly();
        });
        assertThat(service.getGame(id).getStatus()).isEqualTo(GameStatus.WAITING_FOR_PLAYERS);
        assertThat(statistics.read().started()).isEqualTo(before.started());
        service.startGame(id, hosted.hostToken());
        var after = statistics.read();
        assertThat(after.started()).isEqualTo(before.started() + 1);
        assertThat(after.finished()).isEqualTo(before.finished());
        assertThat(after.groups()).anySatisfy(group -> {
            assertThat(group.playerCount()).isEqualTo(2);
            assertThat(group.started()).isPositive();
        });
        service.getGame(id);
        service.getPlayerGame(id, host.player().getId(), host.token());
        assertThatThrownBy(() -> service.startGame(id, hosted.hostToken())).isInstanceOf(IllegalStateException.class);
        assertThat(statistics.read()).isEqualTo(after);
    }

    @Test void rolledBackExpiryDoesNotCountButCommittedDeadlineCompletionDoes() {
        var hosted = service.createHostedGame();
        var id = hosted.game().getId();
        var player = service.addPlayer(id, "A");
        service.addPlayer(id, "B");
        service.startGame(id, hosted.hostToken());
        var tx = new TransactionTemplate(manager);
        tx.executeWithoutResult(ignored -> {
            var game = games.findByIdForUpdate(id).orElseThrow();
            game.getContinuous().deadline = java.time.Instant.now().minusSeconds(1);
            game.getContinuous().nextTick = java.time.Instant.now().plusSeconds(10);
            games.save(game);
        });
        var before = statistics.read();
        assertThatThrownBy(() -> service.appendCommand(id, player.player().getId(), player.token(),
                se.segersten.wreckage.game.domain.MovementOrder.FORWARD_1, UUID.randomUUID()))
                .isInstanceOf(IllegalStateException.class);
        assertThat(service.getGame(id).getStatus()).isEqualTo(GameStatus.RUNNING);
        assertThat(statistics.read()).isEqualTo(before);
        service.advanceTick(id);
        service.advanceTick(id);
        assertThat(service.getGame(id).getStatus()).isEqualTo(GameStatus.FINISHED);
        assertThat(statistics.read().started()).isEqualTo(before.started());
        assertThat(statistics.read().finished()).isEqualTo(before.finished() + 1);
        var fresh = new JdbcGameStatistics("jdbc:h2:mem:finished-seed-" + UUID.randomUUID() + ";DB_CLOSE_DELAY=-1");
        tx.executeWithoutResult(ignored -> new StatisticsInitialization(games, fresh).run(null));
        var seeded = fresh.read();
        assertThat(seeded.finished()).isPositive();
        assertThat(seeded.started()).isGreaterThanOrEqualTo(seeded.finished());
        tx.executeWithoutResult(ignored -> new StatisticsInitialization(games, fresh).run(null));
        assertThat(fresh.read()).isEqualTo(seeded);
    }

    @Test void initializationSeedsAvailableGamesAndRepeatedConcurrentMilestonesRemainIdempotent() throws Exception {
        var hosted = service.createHostedGame();
        service.addPlayer(hosted.game().getId(), "A");
        service.addPlayer(hosted.game().getId(), "B");
        service.startGame(hosted.game().getId(), hosted.hostToken());
        service.createHostedGame(); // waiting lobby must not contribute
        var fresh = new JdbcGameStatistics("jdbc:h2:mem:seed-" + UUID.randomUUID() + ";DB_CLOSE_DELAY=-1");
        var init = new StatisticsInitialization(games, fresh);
        var tx = new TransactionTemplate(manager);
        tx.executeWithoutResult(ignored -> init.run(null));
        var initial = fresh.read();
        assertThat(initial.started()).isPositive();
        long available = tx.execute(ignored -> (long) games.findAllByStatus(GameStatus.RUNNING).size() + games.findAllByStatus(GameStatus.FINISHED).size());
        assertThat(initial.started()).isEqualTo(available);
        UUID finishedId = UUID.randomUUID();
        try (var executor = Executors.newFixedThreadPool(8)) {
            var futures = IntStream.range(0, 40).mapToObj(index -> executor.submit(() -> fresh.record(finishedId, 3, index % 2 == 0))).toList();
            for (var future : futures) future.get();
        }
        var after = fresh.read();
        assertThat(after.started()).isEqualTo(initial.started() + 1);
        assertThat(after.finished()).isEqualTo(initial.finished() + 1);
        tx.executeWithoutResult(ignored -> init.run(null));
        assertThat(fresh.read()).isEqualTo(after);
        assertThat(after.trackingStartedAt()).isEqualTo(initial.trackingStartedAt());
    }
}
