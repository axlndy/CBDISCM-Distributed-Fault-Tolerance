#!/bin/sh
# =====================================================================
# REPLICA DATABASE: startup script
# Runs every time the replica container starts.
#   - First start (empty data folder): copy the whole primary database.
#   - Every start after that: just start PostgreSQL in "standby" mode,
#     where it keeps receiving every change from the primary.
# =====================================================================
set -e

# PG_VERSION only exists once a database has been copied here.
if [ ! -s "$PGDATA/PG_VERSION" ]; then
  echo "[replica] No data yet. Waiting for the primary..."

  # Wait until the primary accepts connections over the network.
  until pg_isready -h postgres -p 5432 -U replicator; do
    sleep 1
  done

  echo "[replica] Copying the primary database..."
  # pg_basebackup makes a full copy of the primary:
  #   -h postgres     the primary's container name
  #   -U replicator   the user created in Part 1
  #   -D "$PGDATA"    where to put the copy
  #   -Xs             also stream changes made while copying
  #   -R              set this copy up as a replica (standby) that keeps syncing
  PGPASSWORD="$REPLICATION_PASSWORD" pg_basebackup \
    -h postgres -p 5432 -U replicator -D "$PGDATA" -Xs -R -P -c fast
    
  # PostgreSQL refuses to start unless only its own user can access the folder.
  chmod 700 "$PGDATA"
  echo "[replica] Copy done."
fi

# Start PostgreSQL. Because of -R above, it runs as a read-only replica.
exec postgres