# Tic Tac Toe - Real-Time Online Multiplayer

A complete, modern, responsive, and minimalist web application for playing Tic Tac Toe online in real time with another player.

## Features

- **Real-Time Synchronization**: Instant move synchronization between players.
- **Two Connection Modes**:
  - **Server Mode (Socket.io)**: Run a dedicated Express/Socket.io backend server for connection synchronization.
  - **Peer-to-Peer Mode (WebRTC/PeerJS)**: Run the game serverless! Open the files directly in your browser without running any command line servers.
- **Clean & Premium Design**: Built using high-quality Inter typography, smooth borders, soft shadow layers, and custom-styled grids.
- **Micro-Animations**: Features dynamic cell scaling, active turn indicators, line highlights for the winning combination, and smooth SVG draw animations for X and O.
- **Robust Game Loop**: Handshakes room creations/joins, strictly alternates turns, blocks invalid/occupied actions, manages dual consensus restart ("Play Again"), and pauses/signals player disconnections.

---

## Getting Started

You can run this project in two different ways depending on your system tools.

### Option A: Standalone Peer-to-Peer Mode (No Installation Required)

This mode operates serverless using WebRTC (via PeerJS public brokers) and requires no installation of Node.js or command line configuration.

1. Locate the `public` directory in the project files.
2. Double-click [index.html](file:///c:/Users/prati/Documents/kushal/Tic%20Tac%20Toe/public/index.html) (or open it in a browser).
3. The game will boot up and display `Peer-to-Peer Mode` in the footer.
4. **Create a Room**: Click "Create Room" to receive a unique 6-character room ID.
5. **Join a Room**: Open the file in another tab or send the ID to a friend on another device. Enter the room ID and click "Join Room" to start playing instantly.

### Option B: Dedicated Server Mode (Node.js + Socket.io)

If you have Node.js installed, you can launch a dedicated local web server to serve the assets and synchronize socket connections.

1. Open a terminal in the root of the project directory.
2. Run npm install to install dependencies:
   ```bash
   npm install
   ```
3. Run npm start to boot up the server:
   ```bash
   npm start
   ```
4. Open your browser and navigate to `http://localhost:3000`. The footer will indicate `Server Connected` mode.

---

## File Structure

- [package.json](file:///c:/Users/prati/Documents/kushal/Tic%20Tac%20Toe/package.json): Root configuration and dependencies.
- [server.js](file:///c:/Users/prati/Documents/kushal/Tic%20Tac%20Toe/server.js): Express and Socket.io server script.
- **public/**:
  - [index.html](file:///c:/Users/prati/Documents/kushal/Tic%20Tac%20Toe/public/index.html): Clean HTML single page.
  - [style.css](file:///c:/Users/prati/Documents/kushal/Tic%20Tac%20Toe/public/style.css): Custom variables, designs, and animations.
  - [app.js](file:///c:/Users/prati/Documents/kushal/Tic%20Tac%20Toe/public/app.js): Core game loop, SVG renders, and dual-sync network events.
