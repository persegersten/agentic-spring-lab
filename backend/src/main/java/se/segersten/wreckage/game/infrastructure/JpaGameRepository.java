package se.segersten.wreckage.game.infrastructure;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.stereotype.Repository;

import se.segersten.wreckage.game.domain.Game;
import se.segersten.wreckage.game.domain.GameRepository;
import se.segersten.wreckage.game.domain.GameStatus;

@Repository
public class JpaGameRepository implements GameRepository {

    private final SpringDataGameRepository repository;
    private final se.segersten.wreckage.statistics.application.GameStatistics statistics;

    public JpaGameRepository(SpringDataGameRepository repository,
            se.segersten.wreckage.statistics.application.GameStatistics statistics) {
        this.repository = repository;
        this.statistics = statistics;
    }

    @Override
    @org.springframework.transaction.annotation.Transactional
    public Game save(Game game) {
        GameEntity entity = repository.findByDomainId(game.getId())
                .map(existing -> existing.updateFrom(game))
                .orElseGet(() -> GameEntity.fromDomain(game));
        repository.save(entity);
        if (game.getStatus() != GameStatus.WAITING_FOR_PLAYERS) {
            var id = game.getId();
            int playerCount = game.getPlayers().size();
            boolean finished = game.getStatus() == GameStatus.FINISHED;
            if (!org.springframework.transaction.support.TransactionSynchronizationManager.isSynchronizationActive()) {
                throw new IllegalStateException("Game milestones require a transaction");
            }
            org.springframework.transaction.support.TransactionSynchronizationManager.registerSynchronization(
                new org.springframework.transaction.support.TransactionSynchronization() {
                    @Override public void afterCommit() { statistics.record(id, playerCount, finished); }
                });
        }
        return game;
    }

    @Override
    public Optional<Game> findById(UUID id) {
        return repository.findByDomainId(id).map(GameEntity::toDomain);
    }

    @Override
    public Optional<Game> findByIdForUpdate(UUID id) {
        return repository.findForUpdateByDomainId(id).map(GameEntity::toDomain);
    }

    @Override
    public List<Game> findAllByStatus(GameStatus status) {
        return repository.findAllByStatus(status).stream()
                .map(GameEntity::toDomain)
                .toList();
    }

    @Override
    public List<Game> findAllByStatusForUpdate(GameStatus status) {
        return repository.findAllForUpdateByStatus(status).stream()
                .map(GameEntity::toDomain)
                .toList();
    }
}
