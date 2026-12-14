CREATE TABLE statistics_tracking (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    started_at TIMESTAMP WITH TIME ZONE NOT NULL
);
INSERT INTO statistics_tracking (id, started_at) VALUES (1, CURRENT_TIMESTAMP);
CREATE TABLE game_milestone (
    game_id UUID PRIMARY KEY,
    player_count INTEGER NOT NULL CHECK (player_count > 0),
    finished BOOLEAN NOT NULL
);
