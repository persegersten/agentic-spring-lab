# Wreckage

Multiplayer robot-programming game.

- Backend: Java, Spring Boot.
- Frontend: React and Vite.
- Deployment: Docker Compose on Debian Linux.

## Technical constraints

- The backend is authoritative for game state and rules.
- Game logic must be deterministic and independently testable.
- Use Flyway for database schema changes; never modify applied migrations.

## Documentation

- Consult `docs/game-rules.md` when changing game mechanics.
- Consult architecture documentation when changing module boundaries.
- Consult deployment documentation when changing production infrastructure.

## Testing

- Add or update relevant tests when changing behavior.
- Run relevant automated tests after code changes.
- Report tests executed, results, and any verification that could not be performed.

## Boundaries

- Never deploy to the production VPS without explicit authorization.
- Never access or modify production secrets.
- Do not commit or push unless explicitly requested.

## Agent skills

### Issue tracker

GitHub Issues in `persegersten/agentic-spring-lab`. See `docs/agents/issue-tracker.md`.

### Triage labels

Use the default five triage labels. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: root `GLOSSARY.md` and `docs/adr/`. See `docs/agents/domain.md`.
