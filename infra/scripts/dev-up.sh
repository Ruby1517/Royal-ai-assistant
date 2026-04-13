#!/usr/bin/env sh
set -eu

docker compose -f infra/docker/docker-compose.yml up -d

