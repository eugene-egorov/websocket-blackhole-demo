# Dockerfile
FROM node:20-bookworm-slim

# Tools for blackhole/sniff + init
RUN apt-get update && apt-get install -y --no-install-recommends           iptables iproute2 nftables tcpdump curl ca-certificates dumb-init         && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# deps
COPY package.json package-lock.json* ./
RUN npm ci --omit=dev

# src
COPY server.js ./server.js
COPY public ./public
COPY scripts ./scripts

# scripts
RUN chmod +x /app/scripts/blackhole.sh /app/scripts/sniff.sh         && ln -sf /app/scripts/blackhole.sh /usr/local/bin/blackhole         && ln -sf /app/scripts/sniff.sh     /usr/local/bin/sniff

# main port + control port
EXPOSE 8080 9090

ENTRYPOINT ["/usr/bin/dumb-init", "--"]
CMD ["node", "server.js"]
