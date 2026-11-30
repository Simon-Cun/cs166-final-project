DROP TABLE IF EXISTS PLAYER CASCADE;
DROP TABLE IF EXISTS GAME CASCADE;
DROP TABLE IF EXISTS PUZZLE CASCADE;
DROP TABLE IF EXISTS RESULT CASCADE;
DROP TABLE IF EXISTS PLAYER_GROUP CASCADE;
DROP TABLE IF EXISTS MEMBER_OF CASCADE;
DROP TABLE IF EXISTS TRACKS CASCADE;
DROP TABLE IF EXISTS FEATURES CASCADE;
DROP TABLE IF EXISTS FRIENDS_WITH CASCADE;


CREATE TABLE PLAYER(
    player_id integer GENERATED ALWAYS AS IDENTITY,
    username text NOT NULL UNIQUE,
    email text NOT NULL UNIQUE,
    date_joined date NOT NULL DEFAULT CURRENT_DATE,
    PRIMARY KEY(player_id)
);

-- scoring_type: TRUE = higher score is better (Krillion), FALSE = lower is better (Wordle)
CREATE TABLE GAME(
    game_id integer GENERATED ALWAYS AS IDENTITY,
    name text NOT NULL UNIQUE,
    url text NOT NULL,
    score_label text NOT NULL,
    scoring_type boolean NOT NULL,
    PRIMARY KEY(game_id)
);

CREATE TABLE PUZZLE(
    puzzle_id integer GENERATED ALWAYS AS IDENTITY,
    game_id integer NOT NULL,
    puzzle_number integer NOT NULL,
    puzzle_date date NOT NULL,
    PRIMARY KEY(puzzle_id),
    UNIQUE(game_id, puzzle_number),
    UNIQUE(game_id, puzzle_date),
    FOREIGN KEY(game_id) REFERENCES GAME(game_id)
);

CREATE TABLE RESULT(
    result_id integer GENERATED ALWAYS AS IDENTITY,
    player_id integer NOT NULL,
    puzzle_id integer NOT NULL,
    completed boolean NOT NULL,
    score integer,
    raw_share_text text NOT NULL,
    time_logged timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY(result_id),
    UNIQUE(player_id, puzzle_id),
    CHECK(NOT completed OR score IS NOT NULL),
    FOREIGN KEY(player_id) REFERENCES PLAYER(player_id),
    FOREIGN KEY(puzzle_id) REFERENCES PUZZLE(puzzle_id)
);

-- PLAYER_GROUP is used because GROUP is a reserved word
CREATE TABLE PLAYER_GROUP(
    group_id integer GENERATED ALWAYS AS IDENTITY,
    name text NOT NULL UNIQUE,
    creator_id integer NOT NULL,
    date_created date NOT NULL DEFAULT CURRENT_DATE,
    PRIMARY KEY(group_id),
    FOREIGN KEY(creator_id) REFERENCES PLAYER(player_id)
);

CREATE TABLE MEMBER_OF(
    player_id integer,
    group_id integer,
    role text NOT NULL CHECK(role IN ('admin', 'member')),
    joined_on date NOT NULL DEFAULT CURRENT_DATE,
    PRIMARY KEY(player_id, group_id),
    FOREIGN KEY(player_id) REFERENCES PLAYER(player_id),
    FOREIGN KEY(group_id) REFERENCES PLAYER_GROUP(group_id)
);

CREATE TABLE TRACKS(
    player_id integer,
    game_id integer,
    date_added date NOT NULL DEFAULT CURRENT_DATE,
    PRIMARY KEY(player_id, game_id),
    FOREIGN KEY(player_id) REFERENCES PLAYER(player_id),
    FOREIGN KEY(game_id) REFERENCES GAME(game_id)
);

CREATE TABLE FEATURES(
    group_id integer,
    game_id integer,
    date_added date NOT NULL DEFAULT CURRENT_DATE,
    PRIMARY KEY(group_id, game_id),
    FOREIGN KEY(group_id) REFERENCES PLAYER_GROUP(group_id),
    FOREIGN KEY(game_id) REFERENCES GAME(game_id)
);

CREATE TABLE FRIENDS_WITH(
    requester_id integer,
    addressee_id integer,
    status text NOT NULL CHECK(status IN ('pending', 'accepted')),
    since date,
    PRIMARY KEY(requester_id, addressee_id),
    CHECK(requester_id <> addressee_id),
    CHECK((status = 'accepted') = (since IS NOT NULL)),
    FOREIGN KEY(requester_id) REFERENCES PLAYER(player_id),
    FOREIGN KEY(addressee_id) REFERENCES PLAYER(player_id)
);


-- At most one admin per group
CREATE UNIQUE INDEX one_admin_per_group
    ON MEMBER_OF(group_id)
    WHERE role = 'admin';

-- One friendship per pair, in either direction
CREATE UNIQUE INDEX one_friendship_per_pair
    ON FRIENDS_WITH(LEAST(requester_id, addressee_id), GREATEST(requester_id, addressee_id));

-- Leaderboard lookups and incoming friend requests
CREATE INDEX idx_result_puzzle ON RESULT(puzzle_id);
CREATE INDEX idx_member_of_group ON MEMBER_OF(group_id);
CREATE INDEX idx_friends_with_addressee ON FRIENDS_WITH(addressee_id);