// test-game.js
// Tests the game rules without any browsers. Run with: node test-game.js

const { Game } = require('./game');

function show(label, result) {
  console.log(label.padEnd(42), JSON.stringify(result));
}

// A simple fleet: every ship horizontal, starting in column 0 on even rows
const fleet = [
  { size: 5, row: 0, col: 0, horizontal: true },
  { size: 4, row: 2, col: 0, horizontal: true },
  { size: 3, row: 4, col: 0, horizontal: true },
  { size: 3, row: 6, col: 0, horizontal: true },
  { size: 2, row: 8, col: 0, horizontal: true },
];

console.log('--- Placement rules ---');
let game = new Game(1);
show('Overlapping ships (should fail):', game.placeShips(1, [fleet[0], { size: 4, row: 0, col: 0, horizontal: false }, ...fleet.slice(2)]));
show('Ship off the board (should fail):', game.placeShips(1, [{ size: 5, row: 0, col: 8, horizontal: true }, ...fleet.slice(1)]));
show('Only 3 ships (should fail):', game.placeShips(1, fleet.slice(0, 3)));
show('Player 1 valid fleet:', game.placeShips(1, fleet));
show('Player 1 places again (should fail):', game.placeShips(1, fleet));
show('Player 2 valid fleet:', game.placeShips(2, fleet));

console.log('\n--- Shooting rules ---');
show('Player 2 fires first (should fail):', game.fire(2, 9, 9));
show('Player 1 fires at 0,0 (hit):', game.fire(1, 0, 0));
show('Player 1 fires again (should fail):', game.fire(1, 5, 5));
show('Player 2 fires at 9,9 (miss):', game.fire(2, 9, 9));
show('Player 1 repeats 0,0 (should fail):', game.fire(1, 0, 0));
show('Player 1 fires off board (should fail):', game.fire(1, 10, 3));

console.log('\n--- Full game: Player 1 sinks everything ---');
game = new Game(2);
game.placeShips(1, fleet);
game.placeShips(2, fleet);

// Every square that has a ship on it
const shipSquares = [];
for (const s of fleet) {
  for (let i = 0; i < s.size; i++) shipSquares.push([s.row, s.col + i]);
}
// Empty squares for Player 2 to miss on
const emptySquares = [];
for (const row of [1, 3]) {
  for (let col = 0; col < 10; col++) emptySquares.push([row, col]);
}

let result;
shipSquares.forEach(([row, col], i) => {
  result = game.fire(1, row, col);
  if (result.sunkSize) console.log(`  Player 1 sank a ship of size ${result.sunkSize}!`);
  if (!result.gameOver) game.fire(2, emptySquares[i][0], emptySquares[i][1]);
});
show('Final shot:', result);
show('Firing after game over (should fail):', game.fire(2, 5, 5));