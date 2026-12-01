<!--
  Board.svelte
  A 10x10 Battleship grid with A-J / 1-10 labels.
  REUSED: on the placement screen, and twice on the game screen
  ("Your Fleet" and "Enemy Waters").
  Props:
    title           - heading shown above the grid
    cells           - 10x10 array of cell states
    clickable       - true if the player can click this board
    clickableStates - which cell states can be clicked (default: only 'empty')
    previewSquares  - Set of "row,col" squares to highlight (ship placement)
    previewValid    - true = highlight green, false = highlight red
    onCellClick     - function(row, col) when a square is clicked
    onCellEnter     - function(row, col) when the mouse/drag moves over a square
    onCellDrop      - function(row, col) when a ship is dropped on a square
    onLeave         - function() when the mouse leaves the grid
-->
<script>
  import Cell from './Cell.svelte';
  import { key } from '../lib/board.js';

  let {
    title,
    cells,
    clickable = false,
    clickableStates = ['empty'],
    previewSquares = null,
    previewValid = true,
    onCellClick = () => {},
    onCellEnter = null,
    onCellDrop = null,
    onLeave = null,
  } = $props();

  const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];

  // Is this square part of the placement preview? Returns null, 'ok', or 'bad'
  function previewFor(row, col) {
    if (!previewSquares || !previewSquares.has(key(row, col))) return null;
    return previewValid ? 'ok' : 'bad';
  }
</script>

<div class="board">
  <h2>{title}</h2>

  <div class="grid" role="grid" tabindex="-1" onmouseleave={onLeave}>
    <!-- Top-left empty corner, then column numbers 1-10 -->
    <div></div>
    {#each LETTERS as _, col}
      <div class="label">{col + 1}</div>
    {/each}

    <!-- Each row: a letter label, then 10 cells -->
    {#each cells as rowCells, row}
      <div class="label">{LETTERS[row]}</div>
      {#each rowCells as cellState, col}
        <Cell
          state={cellState}
          clickable={clickable && clickableStates.includes(cellState)}
          preview={previewFor(row, col)}
          onclick={() => onCellClick(row, col)}
          onenter={onCellEnter ? () => onCellEnter(row, col) : null}
          ondropship={onCellDrop ? () => onCellDrop(row, col) : null}
        />
      {/each}
    {/each}
  </div>
</div>

<style>
  .board {
    display: inline-block;
  }
  .grid {
    display: grid;
    grid-template-columns: 24px repeat(10, 32px); /* label column + 10 squares */
  }
  .label {
    display: flex;
    align-items: center;
    justify-content: center;
    font-weight: bold;
  }
</style>

