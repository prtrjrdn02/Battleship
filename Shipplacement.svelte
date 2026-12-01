<!--
  ShipPlacement.svelte
  The screen where a player places their 5 ships before the battle.
  - Drag a ship from the dock onto the grid (or click a ship, then click a square)
  - Press R or the Rotate button to switch between horizontal and vertical
  - Click a placed ship to pick it back up
  Props:
    onStart - function(ships) called when the player clicks Start
    waiting - true after the server accepted the ships (locks the screen)
-->
<script>
  import Board from './Board.svelte';
  import { BOARD_SIZE, SHIP_TYPES, key, inBounds, shipSquares, boardFromShips } from '../lib/board.js';

  let { onStart, waiting = false } = $props();

  // Each ship knows its name, size, and position (row/col are null until placed)
  let ships = $state(
    SHIP_TYPES.map((type, id) => ({ id, ...type, row: null, col: null, horizontal: true }))
  );

  let horizontal = $state(true);  // direction for the next ship you place
  let selectedId = $state(0);     // which ship you're placing (starts with the Carrier)
  let hoverSquare = $state(null); // { row, col } under the mouse, for the preview
  let message = $state('');

  // These update automatically whenever `ships` changes
  let board = $derived(boardFromShips(ships));
  let allPlaced = $derived(ships.every((s) => s.row !== null));

  // Which squares to highlight under the mouse, and whether the ship fits there
  let preview = $derived.by(() => {
    if (selectedId === null || hoverSquare === null) {
      return { squares: null, valid: true };
    }
    const ship = ships[selectedId];
    const squares = shipSquares(ship.size, hoverSquare.row, hoverSquare.col, horizontal)
      .filter(([r, c]) => inBounds(r, c))
      .map(([r, c]) => key(r, c));
    return {
      squares: new Set(squares),
      valid: canPlace(ship, hoverSquare.row, hoverSquare.col, horizontal),
    };
  });

  // Can this ship go here? (on the board and not overlapping another ship)
  function canPlace(ship, row, col, horiz) {
    const taken = new Set();
    for (const other of ships) {
      if (other.id === ship.id || other.row === null) continue;
      for (const [r, c] of shipSquares(other.size, other.row, other.col, other.horizontal)) {
        taken.add(key(r, c));
      }
    }
    return shipSquares(ship.size, row, col, horiz).every(
      ([r, c]) => inBounds(r, c) && !taken.has(key(r, c))
    );
  }

  // Put the selected ship with its first square at (row, col)
  function placeSelectedAt(row, col) {
    if (waiting || selectedId === null) return;

    const ship = ships[selectedId];
    if (!canPlace(ship, row, col, horizontal)) {
      message = `The ${ship.name} doesn't fit there.`;
      return;
    }

    ship.row = row;
    ship.col = col;
    ship.horizontal = horizontal;
    message = '';
    hoverSquare = null;

    // Automatically select the next ship that still needs a spot
    const next = ships.find((s) => s.row === null);
    selectedId = next ? next.id : null;
  }

  // Find the placed ship (if any) covering this square
  function shipAt(row, col) {
    return ships.find(
      (s) =>
        s.row !== null &&
        shipSquares(s.size, s.row, s.col, s.horizontal).some(([r, c]) => r === row && c === col)
    );
  }

  // Clicking a square: pick up a ship that's there, or place the selected ship
  function handleCellClick(row, col) {
    if (waiting) return;

    const ship = shipAt(row, col);
    if (ship) {
      ship.row = null;
      ship.col = null;
      selectedId = ship.id;
      horizontal = ship.horizontal;
      message = `Picked up the ${ship.name}.`;
      return;
    }
    placeSelectedAt(row, col);
  }

  function setHover(row, col) {
    // Only update if it actually changed (dragover fires many times a second)
    if (hoverSquare?.row !== row || hoverSquare?.col !== col) {
      hoverSquare = { row, col };
    }
  }

  function rotate() {
    horizontal = !horizontal;
  }

  function handleKeydown(event) {
    if (event.key === 'r' || event.key === 'R') rotate();
  }

  // Place every ship in a random legal spot
  function randomize() {
    for (const ship of ships) {
      ship.row = null;
      ship.col = null;
    }
    for (const ship of ships) {
      let placed = false;
      while (!placed) {
        const horiz = Math.random() < 0.5;
        const row = Math.floor(Math.random() * BOARD_SIZE);
        const col = Math.floor(Math.random() * BOARD_SIZE);
        if (canPlace(ship, row, col, horiz)) {
          ship.row = row;
          ship.col = col;
          ship.horizontal = horiz;
          placed = true;
        }
      }
    }
    selectedId = null;
    message = '';
  }

  function clearBoard() {
    for (const ship of ships) {
      ship.row = null;
      ship.col = null;
    }
    selectedId = 0;
    message = '';
  }

  function start() {
    if (!allPlaced) return;
    // Send only what the server needs
    onStart(ships.map(({ size, row, col, horizontal }) => ({ size, row, col, horizontal })));
  }
</script>

<svelte:window onkeydown={handleKeydown} />

<div class="placement">
  <!-- The "dock": ships waiting to be placed -->
  <div class="dock">
    <h2>Your Ships</h2>
    <p class="hint">
      Drag a ship onto the grid, or click a ship and then click a square.
      Press <strong>R</strong> to rotate. Click a placed ship to pick it back up.
    </p>

    {#each ships as ship (ship.id)}
      <div class="dock-item">
        <span class="ship-name">{ship.name} ({ship.size})</span>

        {#if ship.row === null}
          <div
            class="ship"
            class:vertical={!horizontal}
            class:selected={selectedId === ship.id}
            role="button"
            tabindex="0"
            draggable={!waiting}
            onclick={() => (selectedId = ship.id)}
            onkeydown={(e) => e.key === 'Enter' && (selectedId = ship.id)}
            ondragstart={(e) => {
              selectedId = ship.id;
              e.dataTransfer.setData('text/plain', ship.name); // needed for Firefox
            }}
            ondragend={() => (hoverSquare = null)}
          >
            {#each Array(ship.size) as _}
              <div class="ship-square"></div>
            {/each}
          </div>
        {:else}
          <span class="placed">✓ placed</span>
        {/if}
      </div>
    {/each}

    <div class="controls">
      <button onclick={rotate} disabled={waiting}>
        Rotate: {horizontal ? 'Horizontal ↔' : 'Vertical ↕'}
      </button>
      <button onclick={randomize} disabled={waiting}>Randomize</button>
      <button onclick={clearBoard} disabled={waiting}>Clear</button>
    </div>
  </div>

  <!-- The grid, with messages and the Start button underneath -->
  <div class="board-area">
    <Board
      title="Place Your Fleet"
      cells={board}
      clickable={!waiting}
      clickableStates={['empty', 'ship']}
      previewSquares={preview.squares}
      previewValid={preview.valid}
      onCellClick={handleCellClick}
      onCellEnter={setHover}
      onCellDrop={placeSelectedAt}
      onLeave={() => (hoverSquare = null)}
    />

    {#if message}
      <p class="message">{message}</p>
    {/if}

    {#if waiting}
      <p class="waiting">Ships locked in! Waiting for your opponent to finish placing...</p>
    {:else}
      <button class="start" disabled={!allPlaced} onclick={start}>
        {allPlaced ? 'Start' : 'Place all 5 ships to start'}
      </button>
    {/if}
  </div>
</div>

<style>
  .placement {
    display: flex;
    gap: 40px;
    justify-content: center;
    align-items: flex-start;
    flex-wrap: wrap;
  }
  .board-area {
    display: flex;
    flex-direction: column;
    align-items: center;
  }
  .dock {
    width: 260px;
    text-align: left;
  }
  .hint {
    font-size: 14px;
    color: #555;
  }
  .dock-item {
    min-height: 40px;
    margin-bottom: 10px;
  }
  .ship-name {
    display: block;
    font-size: 14px;
    font-weight: bold;
  }
  .ship {
    display: inline-flex;
    cursor: grab;
    border: 2px solid transparent;
    padding: 2px;
  }
  .ship.vertical {
    flex-direction: column;
  }
  .ship.selected {
    border-color: #f5a623;
  }
  .ship-square {
    width: 24px;
    height: 24px;
    background: #7a7a7a;
    border: 1px solid #444;
  }
  .placed {
    color: #2e9e4f;
    font-size: 14px;
  }
  .controls {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 10px;
  }
  .start {
    margin-top: 16px;
    padding: 10px 30px;
    font-size: 18px;
  }
  .message {
    color: #b00020;
  }
  .waiting {
    font-weight: bold;
  }
</style>