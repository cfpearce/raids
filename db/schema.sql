-- RAID log schema for Aurora DSQL.
-- Run once as the DSQL admin user (see README). DSQL notes:
--   * one DDL statement per transaction, so run this with autocommit on (psql default)
--   * no foreign keys; the API checks that categories and items belong to their project
--   * secondary indexes are built with CREATE INDEX ASYNC
-- For a local Postgres, remove the word ASYNC from the index statements.

CREATE TABLE projects (
    id          UUID PRIMARY KEY,
    name        TEXT NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE categories (
    id          UUID PRIMARY KEY,
    project_id  UUID NOT NULL,
    parent_id   UUID,              -- NULL = top-level category in the project
    name        TEXT NOT NULL,
    sort_order  INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE items (
    id           UUID PRIMARY KEY,
    project_id   UUID NOT NULL,
    category_id  UUID,             -- NULL = sits directly under the project
    kind         TEXT NOT NULL,    -- risk | action | issue | dependency
    title        TEXT NOT NULL,
    description  TEXT NOT NULL DEFAULT '',
    owner        TEXT NOT NULL DEFAULT '',
    status       TEXT NOT NULL,    -- red | amber | green | closed
    due_date     DATE,             -- when due_is_week, the Monday of the due week
    due_is_week  BOOLEAN NOT NULL DEFAULT false,
    jira_keys    TEXT NOT NULL DEFAULT '',   -- comma-separated, e.g. 'ABC-12,ABC-40'
    version      INTEGER NOT NULL DEFAULT 1, -- optimistic lock for edits
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by   TEXT NOT NULL DEFAULT '',
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_by   TEXT NOT NULL DEFAULT ''
);

CREATE INDEX ASYNC categories_project_idx ON categories (project_id);
CREATE INDEX ASYNC categories_parent_idx  ON categories (parent_id);
CREATE INDEX ASYNC items_project_idx      ON items (project_id);
CREATE INDEX ASYNC items_category_idx     ON items (category_id);
