const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 3000;

// Serve static files from the 'public' directory
app.use(express.static(path.join(__dirname, 'public')));

// In-memory store for active rooms
// Room structure:
// {
//   id: string,
//   players: {
//     X: socket.id,
//     O: socket.id
//   },
//   board: Array(9).fill(null),
//   turn: 'X',
//   status: 'waiting' | 'active' | 'ended',
//   playAgainConsent: {
//     X: false,
//     O: false
//   }
// }
const rooms = new Map();

// Helper to generate a unique 6-character room ID
function generateRoomId() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let result = '';
  do {
    result = '';
    for (let i = 0; i < 6; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
  } while (rooms.has(result));
  return result;
}

// Check if there is a winner
function checkWin(board) {
  const lines = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8], // rows
    [0, 3, 6], [1, 4, 7], [2, 5, 8], // columns
    [0, 4, 8], [2, 4, 6]             // diagonals
  ];

  for (let i = 0; i < lines.length; i++) {
    const [a, b, c] = lines[i];
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a], line: lines[i] };
    }
  }

  if (board.every(cell => cell !== null)) {
    return { winner: 'draw', line: null };
  }

  return null;
}

io.on('connection', (socket) => {
  console.log(`User connected: ${socket.id}`);

  // 1. Create Room
  socket.on('createRoom', () => {
    const roomId = generateRoomId();
    const room = {
      id: roomId,
      players: {
        X: socket.id,
        O: null
      },
      board: Array(9).fill(null),
      turn: 'X',
      status: 'waiting',
      playAgainConsent: {
        X: false,
        O: false
      }
    };
    rooms.set(roomId, room);
    socket.join(roomId);
    
    socket.emit('roomCreated', { roomId, role: 'X' });
    console.log(`Room created: ${roomId} by player X (${socket.id})`);
  });

  // 2. Join Room
  socket.on('joinRoom', (roomId) => {
    const cleanRoomId = roomId.trim().toUpperCase();
    const room = rooms.get(cleanRoomId);

    if (!room) {
      socket.emit('errorMsg', 'Room not found. Please check the ID and try again.');
      return;
    }

    if (room.players.X && room.players.O) {
      socket.emit('errorMsg', 'Room is full.');
      return;
    }

    // Determine the empty slot and assign role
    let role = null;
    if (!room.players.X) {
      room.players.X = socket.id;
      role = 'X';
    } else if (!room.players.O) {
      room.players.O = socket.id;
      role = 'O';
    }

    socket.join(cleanRoomId);
    socket.emit('roomJoined', { roomId: cleanRoomId, role });
    console.log(`Player joined room ${cleanRoomId} as role ${role} (${socket.id})`);

    // Once both players are present, start the game
    if (room.players.X && room.players.O) {
      room.status = 'active';
      room.board = Array(9).fill(null);
      room.turn = 'X';
      room.playAgainConsent.X = false;
      room.playAgainConsent.O = false;
      
      io.to(cleanRoomId).emit('gameStart', {
        board: room.board,
        turn: room.turn,
        players: room.players
      });
      console.log(`Game started in room: ${cleanRoomId}`);
    }
  });

  // 3. Make Move
  socket.on('makeMove', ({ roomId, index }) => {
    const room = rooms.get(roomId);
    if (!room || room.status !== 'active') return;

    // Identify player role
    let role = null;
    if (socket.id === room.players.X) role = 'X';
    if (socket.id === room.players.O) role = 'O';

    // Validate turn, vacancy, and boundaries
    if (!role || room.turn !== role || room.board[index] !== null || index < 0 || index > 8) {
      return;
    }

    // Update board state
    room.board[index] = role;

    // Check for game end
    const result = checkWin(room.board);
    if (result) {
      room.status = 'ended';
      io.to(roomId).emit('gameOver', {
        board: room.board,
        winner: result.winner,
        line: result.line
      });
      console.log(`Game over in room ${roomId}: ${result.winner === 'draw' ? 'Draw' : result.winner + ' wins'}`);
    } else {
      // Toggle turn
      room.turn = room.turn === 'X' ? 'O' : 'X';
      io.to(roomId).emit('boardUpdate', {
        board: room.board,
        turn: room.turn
      });
    }
  });

  // 4. Play Again Consent
  socket.on('playAgain', (roomId) => {
    const room = rooms.get(roomId);
    if (!room || room.status !== 'ended') return;

    let role = null;
    if (socket.id === room.players.X) role = 'X';
    if (socket.id === room.players.O) role = 'O';

    if (!role) return;

    room.playAgainConsent[role] = true;
    
    // Notify the player they are waiting
    socket.emit('waitingForOpponent');

    // Notify the other player (if connected)
    const opponentRole = role === 'X' ? 'O' : 'X';
    const opponentSocketId = room.players[opponentRole];
    if (opponentSocketId) {
      io.to(opponentSocketId).emit('opponentWantsPlayAgain');
    }

    // Reset game if both players consent
    if (room.playAgainConsent.X && room.playAgainConsent.O) {
      room.status = 'active';
      room.board = Array(9).fill(null);
      room.turn = 'X';
      room.playAgainConsent.X = false;
      room.playAgainConsent.O = false;

      io.to(roomId).emit('gameStart', {
        board: room.board,
        turn: room.turn,
        players: room.players
      });
      console.log(`Game reset/restarted in room: ${roomId}`);
    }
  });

  // 5. Disconnection
  socket.on('disconnect', () => {
    console.log(`User disconnected: ${socket.id}`);
    
    // Find room occupied by this user
    for (const [roomId, room] of rooms.entries()) {
      let roleDisconnected = null;
      if (room.players.X === socket.id) roleDisconnected = 'X';
      if (room.players.O === socket.id) roleDisconnected = 'O';

      if (roleDisconnected) {
        // Clear that slot
        room.players[roleDisconnected] = null;
        room.status = 'waiting';
        room.playAgainConsent[roleDisconnected] = false;

        // If room is completely empty, clean it up
        if (!room.players.X && !room.players.O) {
          rooms.delete(roomId);
          console.log(`Room ${roomId} deleted (empty)`);
        } else {
          // Notify remaining player that opponent disconnected
          io.to(roomId).emit('opponentDisconnected');
          console.log(`Player ${roleDisconnected} disconnected from room ${roomId}. Room paused.`);
        }
      }
    }
  });
});
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});
server.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});
