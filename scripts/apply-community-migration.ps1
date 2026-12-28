# Apply community_realtime migration to Supabase.
# Usage: .\apply-community-migration.ps1 -DbPassword "your-db-password"
# Get password from: Supabase Dashboard > Project Settings > Database

param([Parameter(Mandatory=$true)][string]$DbPassword)

$ref = "rmidcckafretgjyokujc"
$conn = "postgresql://postgres:$DbPassword@db.$ref.supabase.co:5432/postgres"
$sqlFile = "supabase/migrations/community_realtime.sql"

& "C:\Program Files\PostgreSQL\17\bin\psql.exe" $conn -f $sqlFile -v ON_ERROR_STOP=1
if ($LASTEXITCODE -eq 0) { Write-Host "Migration applied." } else { Write-Host "Failed. Run the SQL manually in Supabase SQL Editor." }
