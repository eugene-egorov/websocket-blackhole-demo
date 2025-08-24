  # ws-half-open-lab

  Docker demo for **WebSocket failure modes**:
  - **Graceful close** (`close(1000)`) — Close frames + TCP FIN.
  - **Abnormal close** (`terminate()` / crash) — no Close frame → TCP FIN/RST → browser reports code **1006**.
  - **Half-open** (network blackhole) — packets silently dropped (no FIN/RST); browser keeps `OPEN` for a long time.

  The UI also exposes a **control WebSocket** to:
  - toggle a **blackhole** (iptables `DROP`) **on the MAIN port**;
  - **stream tcpdump output** (stdout/stderr) into the browser.

  ## Quick start

  ```bash
  docker build -t ws-half-open-lab .
  docker run --rm -it --name ws-demo \
-p 8080:8080 -p 9090:9090 \
--cap-add=NET_ADMIN --cap-add=NET_RAW \
ws-half-open-lab
  ```

  Open: **http://localhost:8080**

  - Left card = main WS demo (`:8080/ws`): ping/pong, buttons `terminate()` and `graceful close()`.
  - Right card = control WS (`:9090/control`): buttons to toggle **blackhole** and to start/stop **sniff**.

  > Why capabilities?  
  > - `NET_ADMIN` — to modify iptables inside the container (blackhole).  
  > - `NET_RAW` — to capture with tcpdump.  
  > Changes apply **only to the container’s network namespace** (not the host), unless you run with `--network=host`.

  ## Scenarios

  1. **Graceful close** — click **Graceful close()** → UI shows `CLOSED (code 1000, clean=true)`.
  2. **Abnormal close** — click **Server terminate()** → quick close with `code 1006, clean=false`.  
     Watch FIN/RST via **sniff flags**.
  3. **Half-open** — click **blackhole ON** in the control pane:
     - main WS stays `OPEN`, no `onclose` event;
     - `pong` stops; banner turns `OPEN (no pong …s)` → classic half-open.
     Turn it off with **blackhole OFF**.

  ## Ports & env

  - Main app: `PORT` (default `8080`) — serves UI and `/ws`.
  - Control WS: `CONTROL_PORT` (default `9090`) — `/control`.
  - Scripts `blackhole` and `sniff` always target **the main `PORT`** (passed via env).

  Example override:
  ```bash
  docker run -e PORT=9090 -e CONTROL_PORT=9091 \
-p 9090:9090 -p 9091:9091 \
--cap-add=NET_ADMIN --cap-add=NET_RAW \
ws-half-open-lab
  ```

  ## Short reference (cheat sheet)

  **Build & Run**
  ```bash
  docker build -t ws-half-open-lab .
  docker run --rm -it --name ws-demo \
-p 8080:8080 -p 9090:9090 \
--cap-add=NET_ADMIN --cap-add=NET_RAW \
ws-half-open-lab
  ```

  **From another shell**
  ```bash
  docker exec ws-demo blackhole on     # enable DROP on main port
  docker exec ws-demo blackhole status # show current rule
  docker exec ws-demo blackhole off    # disable DROP

  docker exec -it ws-demo sniff flags  # tcpdump FIN/RST only
  docker exec -it ws-demo sniff all    # full tcpdump on port
  ```

  **UI buttons**
  - **Server terminate()** → hard drop (expect 1006).
  - **Graceful close()** → proper Close handshake (1000).
  - **blackhole ON/OFF** → iptables DROP toggle for MAIN port.
  - **sniff flags/all/stop** → start/stop tcpdump streaming into the right log column.

  ## Git push

  Create a new GitHub repo and push:
  ```bash
  git init
  git add .
  git commit -m "Initial commit: WebSocket half-open lab"
  git branch -M main
  # SSH (recommended)
  git remote add origin git@github.com:<your-user>/ws-half-open-lab.git
  # or HTTPS (with PAT if 2FA enabled)
  # git remote add origin https://github.com/<your-user>/ws-half-open-lab.git
  git push -u origin main
  ```

  Or with GitHub CLI:
  ```bash
  gh repo create ws-half-open-lab --public --source . --remote origin --push
  ```

  ## License
  MIT
