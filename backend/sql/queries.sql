-- Player stats for one game
SELECT COUNT(*)                                AS played,
       AVG(r.completed::int)                   AS completion_rate,
       AVG(r.score)                            AS avg_score,
       MAX(r.score) FILTER (WHERE r.completed) AS max_score,
       MIN(r.score) FILTER (WHERE r.completed) AS min_score
FROM result r
JOIN puzzle pz USING (puzzle_id)
WHERE r.player_id = 1 AND pz.game_id = 1;

-- Current and longest streak
WITH days AS (
    SELECT pz.puzzle_date AS d
    FROM result r JOIN puzzle pz USING (puzzle_id)
    WHERE r.player_id = 1 AND pz.game_id = 1 AND r.completed
),
runs AS (
    SELECT d, d - (ROW_NUMBER() OVER (ORDER BY d))::int AS grp
    FROM days
),
streaks AS (
    SELECT COUNT(*) AS len, MAX(d) AS last_day
    FROM runs GROUP BY grp
)
SELECT COALESCE(MAX(len), 0)                                          AS longest_streak,
       COALESCE(MAX(len) FILTER (WHERE last_day >= CURRENT_DATE - 1), 0) AS current_streak
FROM streaks;

-- My results for one game
SELECT r.result_id, g.name AS game, pz.puzzle_number, pz.puzzle_date,
       r.completed, r.score, r.time_logged
FROM result r
JOIN puzzle pz USING (puzzle_id)
JOIN game g    USING (game_id)
WHERE r.player_id = 1 AND g.name = 'Wordle'
ORDER BY pz.puzzle_date DESC, g.name;

-- Leaderboard: rank a group's players by average score out of 100, all games, this week
SELECT RANK() OVER (ORDER BY t.points DESC) AS rank,
       t.username,
       t.points,
       t.played
FROM (
    SELECT p.username,
           ROUND(AVG(
               CASE
                   WHEN g.name = 'Krillion' THEN COALESCE(r.score, 0) * 100.0 / 700
                   WHEN r.completed = FALSE THEN 0
                   WHEN g.name = 'Wordle' THEN (7 - r.score) * 100.0 / 6
                   WHEN g.name = 'Connections' THEN (4 - r.score) * 100.0 / 4
               END
           ), 2) AS points,
           COUNT(*) AS played
    FROM result r
    JOIN puzzle pz ON pz.puzzle_id = r.puzzle_id
    JOIN game g ON g.game_id = pz.game_id
    JOIN player p ON p.player_id = r.player_id
    JOIN member_of m ON m.player_id = r.player_id AND m.group_id = 1
    WHERE g.name IN ('Wordle', 'Connections', 'Krillion')
      AND pz.puzzle_date BETWEEN CURRENT_DATE - 6 AND CURRENT_DATE
    GROUP BY p.username
) AS t
ORDER BY rank, t.username;

-- Leaderboard: rank everyone for one game, all time
SELECT RANK() OVER (ORDER BY t.points DESC) AS rank,
       t.username,
       t.points,
       t.played
FROM (
    SELECT p.username,
           ROUND(AVG(
               CASE
                   WHEN g.name = 'Krillion' THEN COALESCE(r.score, 0) * 100.0 / 700
                   WHEN r.completed = FALSE THEN 0
                   WHEN g.name = 'Wordle' THEN (7 - r.score) * 100.0 / 6
                   WHEN g.name = 'Connections' THEN (4 - r.score) * 100.0 / 4
               END
           ), 2) AS points,
           COUNT(*) AS played
    FROM result r
    JOIN puzzle pz ON pz.puzzle_id = r.puzzle_id
    JOIN game g ON g.game_id = pz.game_id
    JOIN player p ON p.player_id = r.player_id
    WHERE g.name IN ('Wordle', 'Connections', 'Krillion')
      AND g.name = 'Wordle'
    GROUP BY p.username
) AS t
ORDER BY rank, t.username;

-- Players in a group who solved every puzzle of a game last week
SELECT g.name, p.username, COUNT(*) AS solved
FROM player p
JOIN member_of m ON m.player_id = p.player_id AND m.group_id = 1
JOIN result r  ON r.player_id = p.player_id AND r.completed
JOIN puzzle pz ON pz.puzzle_id = r.puzzle_id
JOIN game g    ON g.game_id = pz.game_id
WHERE g.name IN ('Wordle', 'Connections', 'Krillion')
  AND pz.puzzle_date BETWEEN CURRENT_DATE - 7 AND CURRENT_DATE - 1
  AND NOT EXISTS (
      SELECT 1
      FROM puzzle pz2
      WHERE pz2.game_id = g.game_id
        AND pz2.puzzle_date BETWEEN CURRENT_DATE - 7 AND CURRENT_DATE - 1
        AND NOT EXISTS (
            SELECT 1
            FROM result r2
            WHERE r2.player_id = p.player_id
              AND r2.puzzle_id = pz2.puzzle_id
              AND r2.completed))
GROUP BY g.name, p.username
ORDER BY g.name, p.username;

-- My friends
SELECT p.player_id, p.username, f.since
FROM friends_with f
JOIN player p ON p.player_id = CASE WHEN f.requester_id = 1
                                    THEN f.addressee_id
                                    ELSE f.requester_id END
WHERE f.status = 'accepted'
  AND 1 IN (f.requester_id, f.addressee_id)
ORDER BY p.username;

-- Incoming friend requests
SELECT p.player_id, p.username
FROM friends_with f
JOIN player p ON p.player_id = f.requester_id
WHERE f.addressee_id = 1 AND f.status = 'pending'
ORDER BY p.username;

-- Outgoing friend requests
SELECT p.player_id, p.username
FROM friends_with f
JOIN player p ON p.player_id = f.addressee_id
WHERE f.requester_id = 1 AND f.status = 'pending'
ORDER BY p.username;

-- Search players by name
SELECT player_id, username
FROM player
WHERE username ILIKE '%ki%' AND player_id <> 1
ORDER BY username
LIMIT 20;

-- My groups with member counts
SELECT g.group_id, g.name, m.role,
       (SELECT COUNT(*) FROM member_of m2 WHERE m2.group_id = g.group_id) AS member_count
FROM member_of m
JOIN player_group g ON g.group_id = m.group_id
WHERE m.player_id = 1
ORDER BY g.name;

-- Members of a group
SELECT p.player_id, p.username, m.role, m.joined_on
FROM member_of m
JOIN player p ON p.player_id = m.player_id
WHERE m.group_id = 1
ORDER BY m.role, p.username;

-- My role in a group
SELECT g.group_id, g.name, m.role
FROM member_of m
JOIN player_group g ON g.group_id = m.group_id
WHERE m.player_id = 1 AND m.group_id = 1;

-- Check if two players are friends
SELECT EXISTS (
    SELECT 1 FROM friends_with
    WHERE status = 'accepted'
      AND ((requester_id = 1 AND addressee_id = 2)
        OR (requester_id = 2 AND addressee_id = 1))
) AS is_friend;

-- Writes, rolled back so nothing is saved
BEGIN;

-- Sign up
INSERT INTO player (username, email)
VALUES ('demo_user', 'demo_user@example.com')
RETURNING player_id, username, email, date_joined;

-- Create the puzzle if it is new
INSERT INTO puzzle (game_id, puzzle_number, puzzle_date)
SELECT 1, 99999, DATE '2099-01-01'
WHERE NOT EXISTS (SELECT 1 FROM puzzle WHERE game_id = 1 AND puzzle_number = 99999);

-- Log a result
INSERT INTO result (player_id, puzzle_id, completed, score, raw_share_text)
SELECT 1, puzzle_id, TRUE, 4, 'Wordle 99,999 4/6'
FROM puzzle WHERE game_id = 1 AND puzzle_number = 99999
RETURNING result_id, completed, score, time_logged;

-- Create a group
INSERT INTO player_group (name, creator_id)
VALUES ('Demo Group', 1)
RETURNING group_id, name, date_created;

-- Add me as admin
INSERT INTO member_of (player_id, group_id, role)
SELECT 1, group_id, 'admin' FROM player_group WHERE name = 'Demo Group';

-- Add a friend to the group
INSERT INTO member_of (player_id, group_id, role)
SELECT 2, group_id, 'member' FROM player_group WHERE name = 'Demo Group';

-- Rename the group
UPDATE player_group SET name = 'Demo Group Renamed' WHERE name = 'Demo Group';

-- Remove a member
DELETE FROM member_of
WHERE player_id = 2
  AND group_id = (SELECT group_id FROM player_group WHERE name = 'Demo Group Renamed');

-- Delete the group while it still has members: blocked by the member_of foreign key
DO $$
BEGIN
    DELETE FROM player_group WHERE name = 'Demo Group Renamed';
EXCEPTION WHEN foreign_key_violation THEN
    RAISE NOTICE 'Blocked: %', SQLERRM;
END $$;

-- Delete the group once only the admin is left
DELETE FROM features
WHERE group_id = (SELECT group_id FROM player_group WHERE name = 'Demo Group Renamed');
DELETE FROM member_of
WHERE player_id = 1
  AND group_id = (SELECT group_id FROM player_group WHERE name = 'Demo Group Renamed');
DELETE FROM player_group WHERE name = 'Demo Group Renamed';

-- Send a friend request
INSERT INTO friends_with (requester_id, addressee_id, status)
VALUES (9, 10, 'pending');

-- Accept the request
UPDATE friends_with
SET status = 'accepted', since = CURRENT_DATE
WHERE requester_id = 9 AND addressee_id = 10 AND status = 'pending';

-- Decline the request
DELETE FROM friends_with
WHERE requester_id = 9 AND addressee_id = 10;

ROLLBACK;
