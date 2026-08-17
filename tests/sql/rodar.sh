#!/usr/bin/env bash
# =============================================================================
# Roda as migrations, o seed e os testes SQL contra um Postgres local.
#
#   ./tests/sql/rodar.sh
#
# Sobe um cluster temporário e o derruba ao final. Não toca em nenhum banco
# existente. Requer os binários do PostgreSQL (initdb, pg_ctl, psql).
# =============================================================================
set -euo pipefail

PORTA="${PGPORT_TESTE:-55432}"
RAIZ="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
TMP="$(mktemp -d)"
DADOS="$TMP/pgdata"

# Localiza os binários do Postgres.
if ! command -v initdb >/dev/null 2>&1; then
  for v in 18 17 16 15; do
    if [ -x "/usr/lib/postgresql/$v/bin/initdb" ]; then
      export PATH="/usr/lib/postgresql/$v/bin:$PATH"
      break
    fi
  done
fi
command -v initdb >/dev/null 2>&1 || { echo "PostgreSQL não encontrado."; exit 1; }

limpar() {
  pg_ctl -D "$DADOS" stop -m immediate >/dev/null 2>&1 || true
  rm -rf "$TMP"
}
trap limpar EXIT

echo "→ subindo Postgres temporário na porta $PORTA"
initdb -D "$DADOS" -U postgres --auth=trust >/dev/null
pg_ctl -D "$DADOS" -o "-p $PORTA -k $TMP" -l "$DADOS/log" start >/dev/null
sleep 2

PSQL="psql -h $TMP -p $PORTA -U postgres -v ON_ERROR_STOP=1 -q"

$PSQL -c "create database viamor;" >/dev/null
PSQL="$PSQL -d viamor"

echo "→ stub do ambiente Supabase"
$PSQL -f "$RAIZ/tests/sql/stub_supabase.sql"

echo "→ migrations"
for f in "$RAIZ"/supabase/migrations/*.sql; do
  echo "   $(basename "$f")"
  $PSQL -f "$f"
done

echo "→ seed"
$PSQL -f "$RAIZ/supabase/seed.sql"

echo "→ testes"
$PSQL -f "$RAIZ/tests/sql/fluxo_completo.sql"
$PSQL -f "$RAIZ/tests/sql/login_social.sql"
$PSQL -f "$RAIZ/tests/sql/politicas_rls.sql"

echo ""
echo "✅ Tudo passou."
