#!/bin/zsh
# Check if Docker is running
if ! docker info > /dev/null 2>&1; then
  echo "Docker is not running. Please start Docker Desktop and try again."
  exit 1
fi
# Start backend and frontend containers
docker-compose up --build
