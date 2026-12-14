# Wreckage

A multiplayer game in which human and automated participants program robots and compete to capture flags.

## Language

**Started game**:
A game whose host has begun play, including a game that later becomes a **Finished game**. A lobby still waiting for play to begin is not a started game.

**Finished game**:
A **Started game** that has ended because all flags have owners or the match duration has expired.

**Player count**:
The number of human and automated participants in a game when play begins.

**Game statistics**:
Cumulative counts of **Started game** and **Finished game** instances, both overall and grouped by **Player count**. Initial totals include games still available when tracking begins; subsequent totals remain available after restarts.

**Status-page call**:
A successful request to view the public statistics page, including reloads and automated callers. The displayed cumulative count includes the current request.
