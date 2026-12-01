// server.js
// The "mail room" of the game. Handles connections, pairs players into
// games, and passes moves to the rule book (game.js). The server is the
// single source of truth: clients only display what the server tells them.

const { WebSocketServer, WebSocket } = require('ws');
const { Game } = require('./game');

const PORT = 8080;
const wss = new WebSocketServer({ port: PORT });

wss.on('listening', () => {
  console.log(`Server running on ws://localhost:${PORT}`);
});

wss.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`Port ${PORT} is already in use. Is another server still running?`);
  } else {
    console.error('Server error:', err);
  }
  process.exit(1);
});

// ---------- Helpers ----------

let waitingPlayer = null; // a socket waiting for an opponent (or null)
let nextGameId = 1;

// Safely send a message to one player (skips if their connection is closed)
function send(socket, message) {
  if (socket && socket.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify(message));
  }
}

// Send the same message to both players in a game
function sendToBoth(game, message) {
  send(game.players[1], message);
  send(game.players[2], message);
}

function sendError(socket, message) {
  send(socket, { type: 'error', message });
}

// ---------- Connections ----------

wss.on('connection', (socket) => {
  console.log('A player connected.');

  socket.on('message', (data) => {
    // If someone sends broken data, don't crash; just tell them
    let msg;
    try {
      msg = JSON.parse(data);
    } catch {
      sendError(socket, 'Invalid message format.');
      return;
    }

    // The "mail sorter": decide what to do based on the message type
    switch (msg.type) {
      case 'join':
        handleJoin(socket, msg);
        break;
      case 'placeShips':
        handlePlaceShips(socket, msg);
        break;
      case 'fire':
        handleFire(socket, msg);
        break;
      case 'leave':
        leaveGame(socket);
        break;
      default:
        sendError(socket, `Unknown message type: ${msg.type}`);
    }
  });

  socket.on('close', () => {
    console.log(`${socket.playerName || 'A player'} disconnected.`);
    leaveGame(socket);
  });
});

// ---------- Message handlers ----------

// A player wants to find an opponent
function handleJoin(socket, msg) {
  const name = (msg.name || '').trim().slice(0, 20);

  if (!name) {
    sendError(socket, 'Please enter a name.');
    return;
  }
  if (socket.game || socket === waitingPlayer) {
    sendError(socket, 'You are already in a game.');
    return;
  }

  socket.playerName = name;

  // Nobody waiting: this player waits
  if (waitingPlayer === null) {
    waitingPlayer = socket;
    send(socket, { type: 'waiting' });
    console.log(`${name} is waiting for an opponent.`);
    return;
  }

  // Someone is waiting: pair them up
  const opponent = waitingPlayer;
  waitingPlayer = null;

  const game = new Game(nextGameId++);
  game.players = { 1: opponent, 2: socket };

  opponent.game = game;
  opponent.playerNumber = 1;
  socket.game = game;
  socket.playerNumber = 2;

  send(opponent, { type: 'matched', playerNumber: 1, opponentName: socket.playerName });
  send(socket, { type: 'matched', playerNumber: 2, opponentName: opponent.playerName });

  console.log(`Game ${game.id} started: ${opponent.playerName} vs ${socket.playerName}`);
}

// A player submits their ship placement
function handlePlaceShips(socket, msg) {
  const game = socket.game;
  if (!game) {
    sendError(socket, 'You are not in a game.');
    return;
  }

  const result = game.placeShips(socket.playerNumber, msg.ships);
  if (!result.ok) {
    sendError(socket, result.error);
    return;
  }

  send(socket, { type: 'shipsAccepted' });
  console.log(`Game ${game.id}: ${socket.playerName} placed their ships.`);

  if (result.bothReady) {
    sendToBoth(game, { type: 'gameStart', turn: game.turn });
    console.log(`Game ${game.id}: battle begins!`);
  }
}

// A player fires at a square
function handleFire(socket, msg) {
  const game = socket.game;
  if (!game) {
    sendError(socket, 'You are not in a game.');
    return;
  }

  const result = game.fire(socket.playerNumber, msg.row, msg.col);
  if (!result.ok) {
    sendError(socket, result.error);
    return;
  }

  // Both players need to know: the shooter updates the enemy board,
  // and the target updates their own board
  sendToBoth(game, {
    type: 'shotResult',
    shooter: socket.playerNumber,
    row: msg.row,
    col: msg.col,
    hit: result.hit,
    sunkSize: result.sunkSize,
    nextTurn: result.nextTurn,
  });

  if (result.gameOver) {
    sendToBoth(game, { type: 'gameOver', winner: result.winner });
    console.log(`Game ${game.id}: ${socket.playerName} wins!`);
  }
}

// A player leaves (Exit button, Play Again, or closed tab)
function leaveGame(socket) {
  if (waitingPlayer === socket) {
    waitingPlayer = null;
  }

  const game = socket.game;
  if (!game) return;

  const opponent = game.players[socket.playerNumber === 1 ? 2 : 1];

  // Only warn the opponent if the game wasn't already finished
  if (game.phase !== 'over') {
    send(opponent, { type: 'opponentLeft' });
  }

  // Free both players so they can join new games
  socket.game = null;
  if (opponent) opponent.game = null;
}