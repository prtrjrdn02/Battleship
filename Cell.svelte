<!--
  Cell.svelte
  One square on the board. REUSED: 100 times inside every Board.
  Props:
    state      - 'empty' | 'ship' | 'hit' | 'miss' (controls the color)
    clickable  - true if the player is allowed to click this square
    preview    - null | 'ok' | 'bad' (ship placement highlight)
    onclick    - function to run when clicked
    onenter    - function to run when the mouse (or a dragged ship) moves over it
    ondropship - function to run when a dragged ship is dropped here
-->
<script>
  let {
    state = 'empty',
    clickable = false,
    preview = null,
    onclick,
    onenter = null,
    ondropship = null,
  } = $props();

  // Browsers only allow dropping if we call preventDefault() during dragover
  function handleDragOver(event) {
    if (!ondropship) return;
    event.preventDefault();
    onenter?.();
  }

  function handleDrop(event) {
    if (!ondropship) return;
    event.preventDefault();
    ondropship();
  }
</script>

<button
  class="cell {state}"
  class:clickable
  class:preview-ok={preview === 'ok'}
  class:preview-bad={preview === 'bad'}
  disabled={!clickable}
  {onclick}
  onmouseenter={onenter}
  ondragover={handleDragOver}
  ondrop={handleDrop}
>
  {#if state === 'hit'}✕{:else if state === 'miss'}•{/if}
</button>

<style>
  .cell {
    width: 32px;
    height: 32px;
    padding: 0;
    border: 1px solid #1e3a5f;
    font-size: 18px;
    font-weight: bold;
    color: white;
    cursor: default;
  }
  .cell.empty { background: #4a90d9; } /* water (blue) */
  .cell.ship  { background: #7a7a7a; } /* ship (gray) */
  .cell.hit   { background: #d93030; } /* hit (red) */
  .cell.miss  { background: #2e9e4f; } /* miss (green) */

  .clickable { cursor: crosshair; }
  .cell.clickable:hover { background: #f5d76e; } /* yellow when aiming */

  /* Ship placement preview */
  /* (":hover" is listed too so the preview wins over the yellow hover) */
  .cell.preview-ok,  .cell.preview-ok:hover  { background: #9be29b; } /* fits here */
  .cell.preview-bad, .cell.preview-bad:hover { background: #f29b9b; } /* doesn't fit */
</style>