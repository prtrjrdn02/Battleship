<!--
  GameOver.svelte
  Darkens the screen and shows YOU WON / YOU LOST with buttons to continue.
  Props:
    won          - true if this player won
    playerName   - this player's name
    opponentName - the other player's name
    onPlayAgain  - function to run when "Play Again" is clicked
    onMenu       - function to run when "Main Menu" is clicked
-->
<script>
  let { won, playerName, opponentName, onPlayAgain, onMenu } = $props();
</script>

<div class="overlay">
  <div class="box">
    <h1 class:won class:lost={!won}>{won ? 'YOU WON!' : 'YOU LOST'}</h1>

    <p>
      {#if won}
        Congratulations, {playerName}! You sank all of {opponentName}'s ships.
      {:else}
        {opponentName} sank all of your ships.
      {/if}
    </p>

    <div class="buttons">
      <button onclick={onPlayAgain}>Play Again</button>
      <button onclick={onMenu}>Main Menu</button>
    </div>
  </div>
</div>

<style>
  .overlay {
    position: fixed;
    inset: 0; /* cover the whole screen */
    background: rgba(0, 0, 0, 0.8);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 10;
  }
  .box {
    text-align: center;
    color: white;
  }
  h1 {
    font-size: 80px;
    margin: 0 0 16px;
    letter-spacing: 4px;
  }
  .won {
    color: #4caf50;
  }
  .lost {
    color: #e53935;
  }
  p {
    font-size: 20px;
  }
  .buttons {
    display: flex;
    gap: 16px;
    justify-content: center;
    margin-top: 24px;
  }
  button {
    padding: 12px 28px;
    font-size: 18px;
  }
</style>