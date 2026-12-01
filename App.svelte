<script>
  import { onMount } from 'svelte';
  import Board from './components/Board.svelte';
  import ShipPlacement from './components/ShipPlacement.svelte';
  import GameOver from './components/GameOver.svelte';
  import { createEmptyBoard, boardFromShips, squareName } from './lib/board.js';

  let socket;

  // Which screen to show: 'menu', 'waiting', 'placing', or 'playing'
  let screen = $state('menu');

  let connected = $state(false);
  let name = $state('');
  let opponentName = $state('');
  let playerNumber = $state(null);
  let errorMessage = $state('');

  // Ship placement
  let shipsLocked = $state(false); // true once the server accepts our ships

  // Battle
  let turn = $state(null);           // whose turn it is: 1 or 2
  let waitingForShot = $state(false); // true after we fire, until the server answers
  let shotMessage = $state('');      // "You hit!", "Bob missed at C4", etc.
  let winner = $state(null);         // 1 or 2 once the game is over
  let showGameOver = $state(false);

  // The two boards. Each is a 10x10 grid of: 'empty', 'ship', 'hit', or 'miss'
  let myBoard = $state(createEmptyBoard());
  let enemyBoard = $state(createEmptyBoard());

  // True when it's this player's turn and they're allowed to fire
  let myTurn = $derived(turn === playerNumber && winner === null);

  onMount(() => {
    socket = new WebSocket('ws://localhost:8080');

    socket.onopen = () => {
      connected = true;
      errorMessage = '';
    };

    socket.onmessage = (event) => {
      handleMessage(JSON.parse(event.data));
    };

    socket.onclose = () => {
      connected = false;
      errorMessage = "Lost connection to the server. Make sure it's running, then refresh the page.";
    };
  });

  // Clear everything from the last game
  function resetGame() {
    myBoard = createEmptyBoard();
    enemyBoard = createEmptyBoard();
    shipsLocked = false;
    turn = null;
    waitingForShot = false;
    shotMessage = '';
    winner = null;
    showGameOver = false;
  }

  // The client's "mail sorter": decides what to do with each server message
  function handleMessage(msg) {
    switch (msg.type) {
      case 'waiting':
        screen = 'waiting';
        break;

      case 'matched':
        resetGame();
        playerNumber = msg.playerNumber;
        opponentName = msg.opponentName;
        screen = 'placing';
        break;

      case 'shipsAccepted':
        shipsLocked = true;
        break;

      case 'gameStart':
        turn = msg.turn;
        shotMessage = myTurn ? 'You go first. Fire at Enemy Waters!' : `${opponentName} goes first.`;
        screen = 'playing';
        break;

      case 'shotResult':
        handleShotResult(msg);
        break;

      case 'gameOver':
        winner = msg.winner;
        // Wait a moment so both players can see the final shot land
        setTimeout(() => (showGameOver = true), 1000);
        break;

      case 'opponentLeft':
        errorMessage = `${opponentName} left the game.`;
        resetGame();
        screen = 'menu';
        break;

      case 'error':
        errorMessage = msg.message;
        waitingForShot = false; // let the player try again
        break;
    }
  }

  // Update the right board and show a message after any shot
  function handleShotResult(msg) {
    const square = squareName(msg.row, msg.col);
    const result = msg.hit ? 'hit' : 'miss';

    if (msg.shooter === playerNumber) {
      // We fired: mark the enemy's board
      enemyBoard[msg.row][msg.col] = result;
      if (msg.sunkSize) {
        shotMessage = `You hit ${square} and SANK their ${msg.sunkSize}-square ship!`;
      } else {
        shotMessage = msg.hit ? `You hit a ship at ${square}!` : `You missed at ${square}.`;
      }
    } else {
      // They fired: mark our own board
      myBoard[msg.row][msg.col] = result;
      if (msg.sunkSize) {
        shotMessage = `${opponentName} hit ${square} and SANK your ${msg.sunkSize}-square ship!`;
      } else {
        shotMessage = msg.hit
          ? `${opponentName} hit your ship at ${square}!`
          : `${opponentName} missed at ${square}.`;
      }
    }

    turn = msg.nextTurn;
    waitingForShot = false;
    errorMessage = '';
  }

  // Safely send a message to the server
  function send(message) {
    if (socket && socket.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify(message));
    } else {
      errorMessage = 'Not connected to the server.';
    }
  }

  function findOpponent(event) {
    event.preventDefault(); // stops the form from reloading the page
    errorMessage = '';
    send({ type: 'join', name });
  }

  // Called by ShipPlacement when the player clicks Start
  function submitShips(ships) {
    errorMessage = '';
    myBoard = boardFromShips(ships); // remember our layout for the battle screen
    send({ type: 'placeShips', ships });
  }

  // Player clicked a square on Enemy Waters
  function fire(row, col) {
    if (!myTurn) {
      errorMessage = "It's not your turn yet.";
      return;
    }
    if (waitingForShot) return; // already fired, waiting for the server
    waitingForShot = true;
    send({ type: 'fire', row, col });
  }

  // Exit button: leave the game and go back to the menu
  function exitGame() {
    send({ type: 'leave' });
    resetGame();
    errorMessage = '';
    screen = 'menu';
  }

  // Play Again: leave this game and look for a new opponent
  function playAgain() {
    send({ type: 'leave' });
    resetGame();
    errorMessage = '';
    send({ type: 'join', name });
  }
</script>

<main>
  <header>
    <h1>Battleship</h1>
    {#if screen !== 'menu'}
      <button class="exit" onclick={exitGame}>Exit</button>
    {/if}
  </header>

  {#if errorMessage}
    <p class="error">{errorMessage}</p>
  {/if}

  {#if screen === 'menu'}
    <form onsubmit={findOpponent}>
      <label>
        Your name:
        <input bind:value={name} maxlength="20" />
      </label>
      <button type="submit" disabled={!connected || !name.trim()}>
        Find Opponent
      </button>
    </form>

  {:else if screen === 'waiting'}
    <p>Waiting for an opponent to join...</p>
    <p><em>(Open this page in another tab to play against yourself.)</em></p>

  {:else if screen === 'placing'}
    <p>You are <strong>{name}</strong> vs <strong>{opponentName}</strong></p>
    <ShipPlacement onStart={submitShips} waiting={shipsLocked} />

  {:else if screen === 'playing'}
    <!-- Turn banner -->
    <div class="turn-banner" class:mine={myTurn}>
      {#if winner !== null}
        Game over
      {:else if myTurn}
        Your turn: fire at Enemy Waters!
      {:else}
        {opponentName}'s turn...
      {/if}
    </div>

    <p class="shot-message">{shotMessage}</p>

    <div class="boards">
      <!-- Same Board component, used twice with different props -->
      <div class:inactive={myTurn}>
        <Board title="Your Fleet ({name})" cells={myBoard} />
      </div>
      <div class:inactive={!myTurn}>
        <Board
          title="Enemy Waters ({opponentName})"
          cells={enemyBoard}
          clickable={myTurn && !waitingForShot && connected}
          onCellClick={fire}
        />
      </div>
    </div>

    <p class="legend">
      <span class="key hit"></span> Hit
      <span class="key miss"></span> Miss
      <span class="key ship"></span> Your ship
    </p>
  {/if}

  {#if showGameOver}
    <GameOver
      won={winner === playerNumber}
      playerName={name}
      {opponentName}
      onPlayAgain={playAgain}
      onMenu={exitGame}
    />
  {/if}
</main>

<style>
  header {
    position: relative;
  }
  .exit {
    position: absolute;
    top: 0;
    right: 0;
    padding: 6px 16px;
  }
  .error {
    color: red;
  }
  .turn-banner {
    display: inline-block;
    padding: 10px 24px;
    border-radius: 8px;
    font-size: 20px;
    font-weight: bold;
    background: #ddd;
    color: #333;
  }
  .turn-banner.mine {
    background: #f5d76e;
  }
  .shot-message {
    min-height: 24px;
    font-size: 18px;
  }
  .boards {
    display: flex;
    gap: 40px;
    justify-content: center;
    flex-wrap: wrap;
  }
  .inactive {
    opacity: 0.6; /* fade the board that isn't "in play" right now */
  }
  .legend {
    margin-top: 16px;
  }
  .key {
    display: inline-block;
    width: 14px;
    height: 14px;
    margin: 0 4px 0 12px;
    vertical-align: middle;
  }
  .key.hit { background: #d93030; }
  .key.miss { background: #2e9e4f; }
  .key.ship { background: #7a7a7a; }
</style>