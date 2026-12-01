// board.js
// Shared helpers for the game boards.

export const BOARD_SIZE = 10;

// The five ships every player gets
export const SHIP_TYPES = [
  { name: 'Carrier', size: 5 },
  { name: 'Battleship', size: 4 },
  { name: 'Cruiser', size: 3 },
  { name: 'Submarine', size: 3 },
  { name: 'Destroyer', size: 2 },
];

// Makes a 10x10 grid where every square is 'empty' (water).
// Each square will be one of: 'empty', 'ship', 'hit', 'miss'
export function createEmptyBoard() {
  return Array.from({ length: BOARD_SIZE }, () => Array(BOARD_SIZE).fill('empty'));
}

// Turns a square into a text label like "3,7" (handy for Sets)
export function key(row, col) {
  return `${row},${col}`;
}

// True if the square is on the board
export function inBounds(row, col) {
  return row >= 0 && row < BOARD_SIZE && col >= 0 && col < BOARD_SIZE;
}

// Lists every [row, col] a ship would cover, starting at (row, col).
// Horizontal ships extend to the right; vertical ships extend down.
export function shipSquares(size, row, col, horizontal) {
  const squares = [];
  for (let i = 0; i < size; i++) {
    squares.push(horizontal ? [row, col + i] : [row + i, col]);
  }
  return squares;
}

// Builds a board showing where the placed ships are
export function boardFromShips(ships) {
  const board = createEmptyBoard();
  for (const ship of ships) {
    if (ship.row === null) continue; // not placed yet
    for (const [r, c] of shipSquares(ship.size, ship.row, ship.col, ship.horizontal)) {
      board[r][c] = 'ship';
    }
  }
  return board;
}

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];

// Turns (row, col) into a name like "B7"
export function squareName(row, col) {
  return `${LETTERS[row]}${col + 1}`;
}