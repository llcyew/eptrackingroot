#!/bin/bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$SCRIPT_DIR/backend"
FRONTEND_DIR="$SCRIPT_DIR/frontend"
BACKEND_PORT=5005
FRONTEND_PORT=5173

export NVM_DIR="$HOME/.nvm"
if [[ -s "$NVM_DIR/nvm.sh" ]]; then
	source "$NVM_DIR/nvm.sh"
	nvm use default >/dev/null 2>&1 || nvm use node >/dev/null 2>&1 || true
fi

cleanup() {
	if [[ -n "${BACKEND_PID:-}" ]]; then
		kill "$BACKEND_PID" 2>/dev/null || true
	fi

	if [[ -n "${FRONTEND_PID:-}" ]]; then
		kill "$FRONTEND_PID" 2>/dev/null || true
	fi
}

trap cleanup EXIT INT TERM

kill_port_processes() {
	local port="$1"
	local pids
	pids="$(lsof -ti tcp:"$port" 2>/dev/null || true)"

	if [[ -n "$pids" ]]; then
		kill -9 $pids 2>/dev/null || true
	fi
}

install_dependencies() {
	local app_dir="$1"

	if [[ ! -d "$app_dir/node_modules" ]]; then
		(cd "$app_dir" && npm ci --no-audit --no-fund)
	fi
}

kill_port_processes "$BACKEND_PORT"
kill_port_processes "$FRONTEND_PORT"

install_dependencies "$BACKEND_DIR"
install_dependencies "$FRONTEND_DIR"

if [[ ! -f "$BACKEND_DIR/inventory.db" ]]; then
	if [[ "${ALLOW_DB_BOOTSTRAP:-false}" == "true" ]]; then
		echo "Database not found. Bootstrapping with seed because ALLOW_DB_BOOTSTRAP=true."
		(cd "$BACKEND_DIR" && npm run seed)
	else
		echo "Database not found at $BACKEND_DIR/inventory.db"
		echo "Refusing to auto-seed to protect data integrity."
		echo "If you are setting up a new system intentionally, run: ALLOW_DB_BOOTSTRAP=true ./start-all.sh"
		exit 1
	fi
fi

(cd "$BACKEND_DIR" && DB_STRICT_UNTOUCHED="${DB_STRICT_UNTOUCHED:-true}" node server.js) &
BACKEND_PID=$!

(cd "$FRONTEND_DIR" && npm run dev -- --port "$FRONTEND_PORT" --host 0.0.0.0) &
FRONTEND_PID=$!

echo "Backend PID: $BACKEND_PID"
echo "Frontend PID: $FRONTEND_PID"

while true; do
	if ! kill -0 "$BACKEND_PID" 2>/dev/null; then
		echo "Backend stopped."
		exit 1
	fi

	if ! kill -0 "$FRONTEND_PID" 2>/dev/null; then
		echo "Frontend stopped."
		exit 1
	fi

	sleep 5
done
