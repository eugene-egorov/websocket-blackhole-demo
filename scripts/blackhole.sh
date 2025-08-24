#!/usr/bin/env bash
# Toggle "TCP blackhole" for the MAIN port inside the container (iptables DROP).
# Requires CAP_NET_ADMIN. Only affects the container's netns.
set -euo pipefail

PORT="${PORT:-8080}"
CHAIN="INPUT"
RULE_SPEC=(-p tcp --dport "$PORT" -j DROP)

status() {
  echo "=== iptables -S $CHAIN | grep dport $PORT ==="
  iptables -S "$CHAIN" | grep -n "dport $PORT" || true
}

on() {
  if iptables -C "$CHAIN" "${RULE_SPEC[@]}" 2>/dev/null; then
    echo "[blackhole] already ON (DROP tcp dport $PORT)"
  else
    iptables -A "$CHAIN" "${RULE_SPEC[@]}"
    echo "[blackhole] ON: dropping incoming tcp:$PORT"
  fi
  echo "Tip: run 'sniff flags' in another shell."
}

off() {
  if iptables -C "$CHAIN" "${RULE_SPEC[@]}" 2>/dev/null; then
    iptables -D "$CHAIN" "${RULE_SPEC[@]}"
    echo "[blackhole] OFF: rule removed for tcp:$PORT"
  else
    echo "[blackhole] already OFF"
  fi
}

case "${1:-}" in
  on) on ;;
  off) off ;;
  status|"") status ;;
  *) echo "Usage: blackhole {on|off|status}"; exit 1 ;;
esac
