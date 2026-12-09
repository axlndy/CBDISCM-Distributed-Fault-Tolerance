#!/bin/sh
# =====================================================================
# PRIMARY DATABASE: replication setup
#
# What this does:
#   Prepares the main (primary) database so a second database (the
#   replica) can make a live copy of it. This is our redundant database.
#
# When it runs:
#   Only ONCE, the first time the primary database is created.
#   PostgreSQL automatically runs every file in /docker-entrypoint-initdb.d/
#   in alphabetical order, so this file (00-) runs before 01-init.sql.
#   To run it again, reset the database: docker compose down -v
# =====================================================================

# Stop immediately if any command below fails (so errors aren't hidden).
set -e

# 1) Create a special database user called "replicator".
#    - LOGIN:       it can connect to the database.
#    - REPLICATION: it is allowed to copy the whole database (normal users can't).
#    - The password comes from REPLICATION_PASSWORD in docker-compose.yml.
#    The replica logs in as this user to copy and keep syncing the data.
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<EOSQL
  CREATE ROLE replicator WITH REPLICATION LOGIN PASSWORD '$REPLICATION_PASSWORD';
EOSQL

# 2) Allow the replicator user to connect for replication.
#    pg_hba.conf is PostgreSQL's list of who may connect and how.
#    This new rule means:
#      host            -> connections over the network (from another container)
#      replication     -> only for copying the database, not normal queries
#      replicator      -> only this user
#      all             -> from any address (the replica container's address)
#      scram-sha-256   -> must use the correct password
#    Without this rule, the replica gets "connection refused".
echo "host replication replicator all scram-sha-256" >> "$PGDATA/pg_hba.conf"