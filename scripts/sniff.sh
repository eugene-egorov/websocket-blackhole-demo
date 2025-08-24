#!/usr/bin/env bash
# Minimal tcpdump wrapper to visualize FIN/RST or all TCP packets for the MAIN port.
# Requires CAP_NET_RAW (and often CAP_NET_ADMIN for promisc).
set -euo pipefail

PORT="${PORT:-8080}"
MODE="${1:-all}"

IF="any" # adjust to 'eth0' if 'any' is not supported

case "$MODE" in
  flags)
    echo "[sniff] FIN/RST only (port $PORT)"
    exec tcpdump -i "$IF" -nn -vv "tcp port $PORT and (tcp[tcpflags] & (tcp-fin|tcp-rst) != 0)"
    ;;
  all)
    echo "[sniff] all tcp packets (port $PORT)"
    exec tcpdump -i "$IF" -nn -vv "tcp port $PORT"
    ;;
  *)
    echo "Usage: sniff [all|flags]"; exit 1
    ;;
esac
