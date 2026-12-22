#!/bin/sh
# Rebuilds the local demo database from scratch (local Postgres on port 5433 only).
set -e
export LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8
PG=/opt/homebrew/opt/postgresql@18/bin
$PG/dropdb -p 5433 -U postgres --if-exists onfocus_fit
$PG/createdb -p 5433 -U postgres onfocus_fit
yarn payload migrate
yarn seed:foods
yarn seed:demo
yarn seed:coaching
yarn seed:exercises
