// --- Game State Variables ---
let syncType = null; // 'socket' or 'peer'
let socket = null;   // Socket.io instance
let peer = null;     // PeerJS instance
let conn = null;     // PeerJS DataConnection instance (for guest-host)

let myRoomId = null;
let myRole = null;       // 'X' or 'O'
let currentTurn = 'X';   // 'X' or 'O'
let isMyTurn = false;
let boardState = Array(9).fill(null);
let gameActive = false;
let iAmHost = false;     // Used only in 'peer' mode
let playAgainClicked = false;
let opponentPlayAgainClicked = false;

// --- DOM Element References ---
const lobbyView = document.getElementById('lobbyView');
const waitingView = document.getElementById('waitingView');
const gameView = document.getElementById('gameView');
const gameCard = document.getElementById('gameCard');

const btnCreateRoom = document.getElementById('btnCreateRoom');
const btnJoinRoom = document.getElementById('btnJoinRoom');
const btnCopyId = document.getElementById('btnCopyId');
const btnLeaveWaiting = document.getElementById('btnLeaveWaiting');
const btnPlayAgain = document.getElementById('btnPlayAgain');
const btnExitGame = document.getElementById('btnExitGame');

const inputRoomId = document.getElementById('inputRoomId');
const displayRoomId = document.getElementById('displayRoomId');
const gameRoomId = document.getElementById('gameRoomId');
const turnIndicator = document.getElementById('turnIndicator');
const roleLabel = document.getElementById('roleLabel');
const boardElement = document.getElementById('board');
const cells = document.querySelectorAll('.cell');

const lobbyError = document.getElementById('lobbyError');
const gameMessage = document.getElementById('gameMessage');
const gameControls = document.getElementById('gameControls');
const waitingForOpponentReset = document.getElementById('waitingForOpponentReset');

const rolePlayerX = document.getElementById('rolePlayerX');
const rolePlayerO = document.getElementById('rolePlayerO');
const connectionType = document.getElementById('connectionType');

// --- Helper Functions ---

// Generate a random ID for PeerJS room
function generateRandomRoomId() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let result = '';
  for (let i = 0; i < 6; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

// Clean and validate input room ID
function getCleanRoomId() {
  return inputRoomId.value.trim().toUpperCase();
}

// Show error messages in lobby
function showLobbyError(msg) {
  lobbyError.textContent = msg;
  lobbyError.classList.remove('hidden');
  setTimeout(() => {
    lobbyError.classList.add('hidden');
  }, 4000);
}

// Transition helper between views
function showView(viewElement) {
  [lobbyView, waitingView, gameView].forEach(v => {
    v.classList.remove('active');
  });
  viewElement.classList.add('active');
}

// Draw X in a cell
function drawX(cell) {
  cell.innerHTML = `
    <svg class="symbol-svg" viewBox="0 0 100 100" fill="none">
      <path class="symbol-x-path" d="M25 25 L75 75" />
      <path class="symbol-x-path symbol-x-path-2" d="M75 25 L25 75" />
    </svg>
  `;
  cell.classList.add('x');
}

// Draw O in a cell
function drawO(cell) {
  cell.innerHTML = `
    <svg class="symbol-svg" viewBox="0 0 100 100" fill="none">
      <circle class="symbol-o-path" cx="50" cy="50" r="28" />
    </svg>
  `;
  cell.classList.add('o');
}

// Render board from state
function renderBoard() {
  cells.forEach((cell, idx) => {
    cell.innerHTML = '';
    cell.className = 'cell';
    const val = boardState[idx];
    if (val === 'X') drawX(cell);
    if (val === 'O') drawO(cell);
  });
}

// Update turn message and state
function updateTurnIndicator() {
  isMyTurn = gameActive && (currentTurn === myRole);
  
  if (!gameActive) {
    turnIndicator.textContent = "Game Over";
    turnIndicator.className = "turn-indicator opponent-turn";
    boardElement.classList.remove('my-turn');
    rolePlayerX.classList.remove('active-player');
    rolePlayerO.classList.remove('active-player');
    return;
  }
  
  if (isMyTurn) {
    turnIndicator.textContent = "Your Turn";
    turnIndicator.className = "turn-indicator your-turn";
    boardElement.classList.add('my-turn');
  } else {
    turnIndicator.textContent = "Opponent's Turn";
    turnIndicator.className = "turn-indicator opponent-turn";
    boardElement.classList.remove('my-turn');
  }

  // Highlight active role badge
  if (currentTurn === 'X') {
    rolePlayerX.classList.add('active-player');
    rolePlayerO.classList.remove('active-player');
  } else {
    rolePlayerO.classList.add('active-player');
    rolePlayerX.classList.remove('active-player');
  }
}

// Initialize clean game interface
function handleGameStart(board, turn) {
  boardState = board;
  currentTurn = turn;
  gameActive = true;
  playAgainClicked = false;
  opponentPlayAgainClicked = false;

  gameMessage.classList.add('hidden');
  gameControls.classList.add('hidden');
  waitingForOpponentReset.classList.add('hidden');
  btnPlayAgain.classList.remove('hidden');

  renderBoard();
  updateTurnIndicator();
  showView(gameView);
}

// Check win conditions locally (used for PeerJS mode)
function localCheckWin(board) {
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

// Handle game end state
function handleGameOver(winner, winLine) {
  gameActive = false;
  boardElement.classList.remove('my-turn');

  // Stylize cells based on win/lose
  cells.forEach((cell, idx) => {
    if (winLine && winLine.includes(idx)) {
      cell.classList.add('winning');
    } else if (winLine) {
      cell.classList.add('faded');
    }
  });

  // Display outcome message
  gameMessage.classList.remove('hidden');
  if (winner === 'draw') {
    gameMessage.className = "status-msg info";
    gameMessage.textContent = "Draw!";
  } else {
    gameMessage.className = "status-msg success";
    gameMessage.textContent = `Player ${winner} Wins!`;
  }

  // Show restart buttons
  gameControls.classList.remove('hidden');
  updateTurnIndicator();
}

// Handle opponent disconnect event
function handleOpponentDisconnected() {
  gameActive = false;
  boardElement.classList.remove('my-turn');
  gameMessage.classList.remove('hidden');
  gameMessage.className = "status-msg error";
  gameMessage.textContent = "Opponent disconnected. Game paused.";
  
  // Hide Play Again option since opponent is gone
  btnPlayAgain.classList.add('hidden');
  waitingForOpponentReset.classList.add('hidden');
  gameControls.classList.remove('hidden');
  updateTurnIndicator();
}

// Clean exit to lobby
function resetAppToLobby() {
  myRoomId = null;
  myRole = null;
  currentTurn = 'X';
  isMyTurn = false;
  boardState = Array(9).fill(null);
  gameActive = false;
  iAmHost = false;
  playAgainClicked = false;
  opponentPlayAgainClicked = false;

  // Clean elements
  inputRoomId.value = '';
  gameRoomId.textContent = '------';
  displayRoomId.textContent = '------';
  
  // Close connection if peer
  if (syncType === 'peer') {
    if (conn) {
      conn.close();
      conn = null;
    }
    if (peer) {
      peer.destroy();
      peer = null;
    }
  } else if (syncType === 'socket' && socket) {
    socket.disconnect();
    socket.connect(); // Reconnect socket to keep it ready for next game
  }

  showView(lobbyView);
}


// --- Synchronizers Implementation ---

// A. Socket.io Event Setup
function setupSocketEvents() {
  socket.on('roomCreated', ({ roomId, role }) => {
    myRoomId = roomId;
    myRole = role;
    iAmHost = true;
    displayRoomId.textContent = roomId;
    gameRoomId.textContent = roomId;
    roleLabel.textContent = `You are Player ${role}`;
    showView(waitingView);
  });

  socket.on('roomJoined', ({ roomId, role }) => {
    myRoomId = roomId;
    myRole = role;
    iAmHost = false;
    displayRoomId.textContent = roomId;
    gameRoomId.textContent = roomId;
    roleLabel.textContent = `You are Player ${role}`;
  });

  socket.on('gameStart', ({ board, turn }) => {
    handleGameStart(board, turn);
  });

  socket.on('boardUpdate', ({ board, turn }) => {
    boardState = board;
    currentTurn = turn;
    renderBoard();
    updateTurnIndicator();
  });

  socket.on('gameOver', ({ board, winner, line }) => {
    boardState = board;
    renderBoard();
    handleGameOver(winner, line);
  });

  socket.on('opponentDisconnected', () => {
    handleOpponentDisconnected();
  });

  socket.on('waitingForOpponent', () => {
    waitingForOpponentReset.classList.remove('hidden');
    btnPlayAgain.classList.add('hidden');
  });

  socket.on('opponentWantsPlayAgain', () => {
    opponentPlayAgainClicked = true;
    if (!playAgainClicked) {
      gameMessage.className = "status-msg info";
      gameMessage.textContent = "Opponent wants to play again!";
    }
  });

  socket.on('errorMsg', (msg) => {
    showLobbyError(msg);
    resetAppToLobby();
  });
}


// B. PeerJS Event Setup (Serverless WebRTC Fallback)
function setupPeerJS(roomId, createMode) {
  // Clear any existing instances
  if (peer) peer.destroy();

  const formattedPeerId = 'TTT-' + roomId;

  if (createMode) {
    // HOST MODE
    iAmHost = true;
    myRole = 'X';
    myRoomId = roomId;
    
    peer = new Peer(formattedPeerId, {
      debug: 1
    });

    peer.on('open', (id) => {
      displayRoomId.textContent = roomId;
      gameRoomId.textContent = roomId;
      roleLabel.textContent = `You are Player X`;
      showView(waitingView);
    });

    peer.on('error', (err) => {
      console.error(err);
      if (err.type === 'unavailable-id') {
        showLobbyError("Room creation failed. Please try again.");
      } else {
        showLobbyError("Network error: " + err.message);
      }
      resetAppToLobby();
    });

    peer.on('connection', (connection) => {
      if (conn && conn.open) {
        // We already have a player, reject third connection
        connection.on('open', () => {
          connection.send({ type: 'error', message: 'Room is full.' });
          setTimeout(() => connection.close(), 500);
        });
        return;
      }

      conn = connection;
      setupPeerConnectionEvents();
    });

  } else {
    // GUEST MODE
    iAmHost = false;
    myRole = 'O';
    myRoomId = roomId;
    gameRoomId.textContent = roomId;
    roleLabel.textContent = `You are Player O`;

    peer = new Peer();

    peer.on('open', (id) => {
      conn = peer.connect(formattedPeerId);
      setupPeerConnectionEvents();
    });

    peer.on('error', (err) => {
      console.error(err);
      showLobbyError("Could not connect to peer server.");
      resetAppToLobby();
    });
  }
}

function setupPeerConnectionEvents() {
  conn.on('open', () => {
    if (iAmHost) {
      // Host initializes player 2 role
      conn.send({ type: 'init', role: 'O' });

      // Host triggers game start locally and informs Guest
      boardState = Array(9).fill(null);
      currentTurn = 'X';
      gameActive = true;
      conn.send({ type: 'gameStart', board: boardState, turn: currentTurn });
      handleGameStart(boardState, currentTurn);
    }
  });

  conn.on('data', (data) => {
    switch (data.type) {
      case 'init':
        // Guest receives configuration
        myRole = data.role;
        roleLabel.textContent = `You are Player ${myRole}`;
        break;

      case 'gameStart':
        // Guest starts the game
        handleGameStart(data.board, data.turn);
        break;

      case 'move':
        if (gameActive && currentTurn !== myRole) {
          // Process move sent by opponent
          boardState[data.index] = currentTurn;
          
          if (iAmHost) {
            // Host is authoritative for checking win state in PeerJS
            const result = localCheckWin(boardState);
            if (result) {
              gameActive = false;
              conn.send({ type: 'gameOver', board: boardState, winner: result.winner, line: result.line });
              renderBoard();
              handleGameOver(result.winner, result.line);
            } else {
              currentTurn = currentTurn === 'X' ? 'O' : 'X';
              conn.send({ type: 'boardUpdate', board: boardState, turn: currentTurn });
              renderBoard();
              updateTurnIndicator();
            }
          } else {
            // Guest just updates board locally and waits for turn update
            renderBoard();
          }
        }
        break;

      case 'boardUpdate':
        boardState = data.board;
        currentTurn = data.turn;
        renderBoard();
        updateTurnIndicator();
        break;

      case 'gameOver':
        boardState = data.board;
        renderBoard();
        handleGameOver(data.winner, data.line);
        break;

      case 'playAgain':
        opponentPlayAgainClicked = true;
        
        if (iAmHost) {
          // If host receives request, and host also wants to play again, host restarts
          if (playAgainClicked) {
            boardState = Array(9).fill(null);
            currentTurn = 'X';
            conn.send({ type: 'gameStart', board: boardState, turn: currentTurn });
            handleGameStart(boardState, currentTurn);
          } else {
            gameMessage.className = "status-msg info";
            gameMessage.textContent = "Opponent wants to play again!";
          }
        } else {
          // Guest receives notification or waits for Host to trigger restart
          if (!playAgainClicked) {
            gameMessage.className = "status-msg info";
            gameMessage.textContent = "Opponent wants to play again!";
          }
        }
        break;

      case 'error':
        showLobbyError(data.message);
        resetAppToLobby();
        break;
    }
  });

  conn.on('close', () => {
    handleOpponentDisconnected();
  });

  conn.on('error', (err) => {
    console.error(err);
    handleOpponentDisconnected();
  });
}


// --- User Interaction & Events ---

// 1. Cell Clicks
cells.forEach((cell) => {
  cell.addEventListener('click', () => {
    const idx = parseInt(cell.getAttribute('data-index'));

    // Validate move locally before sending
    if (!gameActive || !isMyTurn || boardState[idx] !== null) {
      return;
    }

    // Apply move locally
    boardState[idx] = myRole;
    renderBoard();

    if (syncType === 'socket') {
      socket.emit('makeMove', { roomId: myRoomId, index: idx });
    } else if (syncType === 'peer') {
      isMyTurn = false;
      boardElement.classList.remove('my-turn');
      
      if (iAmHost) {
        // Host calculates outcome
        const result = localCheckWin(boardState);
        if (result) {
          gameActive = false;
          conn.send({ type: 'gameOver', board: boardState, winner: result.winner, line: result.line });
          handleGameOver(result.winner, result.line);
        } else {
          currentTurn = 'O';
          conn.send({ type: 'boardUpdate', board: boardState, turn: currentTurn });
          updateTurnIndicator();
        }
      } else {
        // Guest sends move to Host to process
        conn.send({ type: 'move', index: idx });
      }
    }
  });
});

// 2. Create Room button
btnCreateRoom.addEventListener('click', () => {
  if (syncType === 'socket') {
    socket.emit('createRoom');
  } else if (syncType === 'peer') {
    const roomId = generateRandomRoomId();
    setupPeerJS(roomId, true);
  }
});

// 3. Join Room button
btnJoinRoom.addEventListener('click', () => {
  const roomId = getCleanRoomId();
  if (roomId.length !== 6) {
    showLobbyError("Please enter a valid 6-character room ID.");
    return;
  }

  if (syncType === 'socket') {
    socket.emit('joinRoom', roomId);
  } else if (syncType === 'peer') {
    setupPeerJS(roomId, false);
  }
});

// 4. Input auto uppercase
inputRoomId.addEventListener('input', () => {
  inputRoomId.value = inputRoomId.value.toUpperCase();
});

// Enter key submit in Join input
inputRoomId.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    btnJoinRoom.click();
  }
});

// 5. Copy Room ID
btnCopyId.addEventListener('click', () => {
  const id = displayRoomId.textContent;
  if (id && id !== '------') {
    navigator.clipboard.writeText(id).then(() => {
      // Small feedback alert inside copy button
      const origContent = btnCopyId.innerHTML;
      btnCopyId.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#10b981" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>`;
      setTimeout(() => {
        btnCopyId.innerHTML = origContent;
      }, 1500);
    });
  }
});

// 6. Cancel waiting/leave during lobby wait
btnLeaveWaiting.addEventListener('click', () => {
  resetAppToLobby();
});

// 7. Play again consent
btnPlayAgain.addEventListener('click', () => {
  playAgainClicked = true;
  btnPlayAgain.classList.add('hidden');
  waitingForOpponentReset.classList.remove('hidden');

  if (syncType === 'socket') {
    socket.emit('playAgain', myRoomId);
  } else if (syncType === 'peer') {
    conn.send({ type: 'playAgain' });

    if (iAmHost && opponentPlayAgainClicked) {
      // Host resets game if both consent
      boardState = Array(9).fill(null);
      currentTurn = 'X';
      conn.send({ type: 'gameStart', board: boardState, turn: currentTurn });
      handleGameStart(boardState, currentTurn);
    }
  }
});

// 8. Exit game back to main menu
btnExitGame.addEventListener('click', () => {
  resetAppToLobby();
});


// --- Initialization ---

function initSync() {
  // Check if Socket.io is loaded (meaning backend server is running and accessible)
  if (window.io && !window.socketIoFailed) {
    socket = io({
      timeout: 2000,
      reconnectionAttempts: 1
    });

    socket.on('connect', () => {
      syncType = 'socket';
      connectionType.textContent = 'Server Connected';
      setupSocketEvents();
    });

    socket.on('connect_error', () => {
      // Revert to PeerJS serverless connection if socket fails
      if (syncType !== 'socket') {
        initPeerJSFallback();
      }
    });
  } else {
    initPeerJSFallback();
  }
}

function initPeerJSFallback() {
  syncType = 'peer';
  connectionType.textContent = 'Peer-to-Peer Mode';
  console.log("Using PeerJS fallback for online sync.");
}

// Boot up
window.addEventListener('DOMContentLoaded', () => {
  initSync();
});
