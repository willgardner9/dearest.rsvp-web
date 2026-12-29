# Local stack. `just` lists the recipes.

export DEAREST_API_DIR := env("DEAREST_API_DIR", justfile_directory() / "../dearest.rsvp-api")

default:
    @just --list

# Start all services with a live monitor. Keeps the database.
up *args:
    #!/usr/bin/env bash
    set -euo pipefail
    trap 'docker compose --project-directory "$DEAREST_API_DIR" down' EXIT
    process-compose -f process-compose.yaml -U up {{ args }}

# Delete the local database, then start all services.
[confirm("This permanently deletes the local dearest database. Continue? (y/N)")]
fresh *args: wipe (up args)

# Stop the containers. Keeps the database.
down:
    docker compose --project-directory "$DEAREST_API_DIR" down

[private]
wipe:
    docker compose --project-directory "$DEAREST_API_DIR" down -v
