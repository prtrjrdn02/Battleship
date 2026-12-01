// game.js
// The "rule book" for Battleship. This file knows nothing about
// WebSockets; it only decides what's legal and what happens.

const BOARD_SIZE = 10;
const SHIP_SIZES = [5, 4, 3, 3, 2];

// Turns a square into a text label like "3,7" so we can store it in a Set
function key(row, col) {
  return `${row},${col}`;
}

// Player 1's opponent is 2, and Player 2's opponent is 1
function otherPlayer(player) {
  return player === 1 ? 2 : 1;
}

// True if row and col are whole numbers on the 10x10 board
function isValidSquare(row, col) {
  return (
    Number.isInteger(row) && Number.isInteger(col) &&
    row >= 0 && row < BOARD_SIZE &&
    col >= 0 && col < BOARD_SIZE
  );
}

class Game {
  constructor(id) {
    this.id = id;
    this.phase = 'placing'; // 'placing' -> 'playing' -> 'over'
    this.turn = 1;          // Player 1 always goes first
    this.winner = null;

    // Stored by player number 
    this.fleets = { 1: null, 2: null };                      
    this.shotsFired = { 1: new Set(), 2: new Set() };      
  }

  // A player submits their 5 ships.
  // Each ship looks like: { size, row, col, horizontal }
  // Returns { ok: true, bothReady } or { ok: false, error }
  placeShips(player, ships) {
    if (this.phase !== 'placing') {
      return { ok: false, error: 'Ships can only be placed before the game starts.' };
    }
    if (this.fleets[player]) {
      return { ok: false, error: 'You already placed your ships.' };
    }
    if (!Array.isArray(ships) || ships.length !== SHIP_SIZES.length) {
      return { ok: false, error: `You must place exactly ${SHIP_SIZES.length} ships.` };
    }

    // Sizes must be 5, 4, 3, 3, 2 (in any order)
    const sizes = ships.map((s) => s.size).sort((a, b) => b - a);
    if (sizes.join() !== SHIP_SIZES.join()) {
      return { ok: false, error: 'Ships must be sizes 5, 4, 3, 3, and 2.' };
    }

    const occupied = new Set(); // every square used by any ship so far
    const fleet = [];

    for (const ship of ships) {
      const cells = new Set();

      // Walk along the ship one square at a time
      for (let i = 0; i < ship.size; i++) {
        const row = ship.horizontal ? ship.row : ship.row + i;
        const col = ship.horizontal ? ship.col + i : ship.col;

        if (!isValidSquare(row, col)) {
          return { ok: false, error: 'A ship is off the board.' };
        }
        const k = key(row, col);
        if (occupied.has(k)) {
          return { ok: false, error: 'Ships cannot overlap.' };
        }
        occupied.add(k);
        cells.add(k);
      }

      fleet.push({ size: ship.size, cells, hits: 0 });
    }

    this.fleets[player] = fleet;

    // Once both players have placed their ships, they are now pleying 
    if (this.fleets[1] && this.fleets[2]) {
      this.phase = 'playing';
      this.turn = 1;
    }

    return { ok: true, bothReady: this.phase === 'playing' };
  }

  // A player fires at a square on the opponent's board
  // Returns if it was hit or miss or if the game is over
  fire(player, row, col) {
    // --- Prevent illegal moves ---
    if (this.phase !== 'playing') {
      return { ok: false, error: 'The game is not in progress.' };
    }
    if (player !== this.turn) {
      return { ok: false, error: "It's not your turn." };
    }
    if (!isValidSquare(row, col)) {
      return { ok: false, error: 'That square is not on the board.' };
    }
    const k = key(row, col);
    if (this.shotsFired[player].has(k)) {
      return { ok: false, error: 'You already fired at that square.' };
    }

    this.shotsFired[player].add(k);

    // if hit or miss 
    const enemyFleet = this.fleets[otherPlayer(player)];
    const ship = enemyFleet.find((s) => s.cells.has(k));

    let hit = false;
    let sunkSize = null; // the size of the ship that was sunk

    if (ship) {
      hit = true;
      ship.hits++;
      if (ship.hits === ship.size) {
        sunkSize = ship.size;
      }
    }

    // check if it is a win or not 
    const allSunk = enemyFleet.every((s) => s.hits === s.size);
    if (allSunk) {
      this.phase = 'over';
      this.winner = player;
    } else {
      // Switch turns after every shot
      this.turn = otherPlayer(player);
    }

    return { ok: true, hit, sunkSize, gameOver: allSunk, winner: this.winner, nextTurn: this.turn };
  }
}

module.exports = { Game, BOARD_SIZE, SHIP_SIZES };