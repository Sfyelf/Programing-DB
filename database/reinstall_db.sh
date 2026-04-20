#!/bin/bash
set -e

echo "1. Downloading correct SQL file with data..."
wget -qO /home/sfys/my-classic-api/database/init.sql "https://raw.githubusercontent.com/ruslanmv/How-to-create-a-dataframe-in-S3-from-SQL-queries/master/mysqlsampledatabase.sql"

echo "2. Recreating database container to trigger initialization..."
cd /home/sfys/my-classic-api
docker-compose down -v
docker-compose up -d

echo "3. Waiting for MySQL to initialize..."
sleep 15
echo "Database is ready!"
