package se.segersten.wreckage.statistics.application;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import se.segersten.wreckage.game.domain.GameRepository;
import se.segersten.wreckage.game.domain.GameStatus;

@Component
public class StatisticsInitialization implements ApplicationRunner {
    private final GameRepository games;
    private final GameStatistics statistics;
    public StatisticsInitialization(GameRepository games, GameStatistics statistics) {
        this.games = games;
        this.statistics = statistics;
    }
    @Override @Transactional(readOnly = true)
    public void run(ApplicationArguments arguments) {
        for (var status : new GameStatus[] {GameStatus.RUNNING, GameStatus.FINISHED}) {
            for (var game : games.findAllByStatus(status)) {
                statistics.record(game.getId(), game.getPlayers().size(), status == GameStatus.FINISHED);
            }
        }
    }
}
