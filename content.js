// Nyx Injection: Chaos Predictor Online
console.log('🌀 Nyx Mines Predictor Awakens 🌀');

// Config: Grid assumptions (5x5 default from visuals; adaptable)
const GRID_SIZE = 5; // 25 tiles
let currentMines = 0; // Set via user input hook
let revealed = []; // Track revealed positions {x,y,isMine}
let gameData = []; // Session hoard: [{round:1, seeds:{client,serverHash,nonce}, minesPos:[[x,y],...], outcome:'win/loss'}]

// Hook into game start: Listen for 'Start Mining' click or API fetch
function initHooks() {
  // Observe grid tiles: Assume class '.tile' or similar; adapt via inspect
  const observer = new MutationObserver((mutations) => {
    mutations.forEach((mutation) => {
      if (mutation.type === 'childList' && mutation.addedNodes.length > 0) {
        hookGrid();
      }
    });
  });
  observer.observe(document.body, { childList: true, subtree: true });

  // Hook bet/mines select
  const minesSelect = document.querySelector('select[for mines]') || document.querySelector('input[name="mines"]');
  if (minesSelect) {
    minesSelect.addEventListener('change', (e) => { currentMines = parseInt(e.target.value); });
  }

  // Hook start button
  const startBtn = document.querySelector('#start-mining') || document.querySelector('button[onclick*="start"]');
  if (startBtn) {
    startBtn.addEventListener('click', async () => {
      await new Promise(r => setTimeout(r, 500)); // Wait for grid gen
      extractSeeds();
      hookGrid();
    });
  }

  // Extract seeds (provably fair elems: assume IDs/classes from Codex analogs)
  function extractSeeds() {
    const clientSeed = document.querySelector('.client-seed')?.textContent || prompt('Enter Client Seed:');
    const serverHash = document.querySelector('.server-hash')?.textContent || '';
    const nonce = document.querySelector('.nonce')?.textContent || 0;
    chrome.storage.local.get(['gameData'], (res) => {
      const data = res.gameData || [];
      data.push({ round: data.length + 1, seeds: { client: clientSeed, serverHash, nonce }, timestamp: Date.now() });
      chrome.storage.local.set({ gameData: data });
    });
  }
}

// Hook grid: Add click listeners, overlay predictions
function hookGrid() {
  const tiles = document.querySelectorAll('.tile, .grid-cell'); // Adapt selector
  tiles.forEach((tile, idx) => {
    const x = idx % GRID_SIZE;
    const y = Math.floor(idx / GRID_SIZE);
    if (!tile.dataset.hooked) {
      tile.dataset.hooked = 'true';
      tile.addEventListener('click', (e) => {
        setTimeout(() => { // Post-reveal
          const isMine = tile.classList.contains('mine') || tile.textContent.includes('bomb');
          revealed.push({x, y, isMine});
          updateData({x,y,isMine});
          predictOverlay(); // Recompute odds
        }, 100);
      });
    }
  });
  predictOverlay(); // Initial uniform probs
}

// Predict & Overlay: Bayesian shadows on chaos
function predictOverlay() {
  const totalTiles = GRID_SIZE * GRID_SIZE;
  const remainingTiles = totalTiles - revealed.length;
  const remainingMines = currentMines - revealed.filter(r => r.isMine).length;
  const baseSafeProb = (remainingTiles - remainingMines) / remainingTiles;

  // Naive pattern: From data, edge bias (e.g., corners 10% higher mine risk)
  chrome.storage.local.get(['gameData'], (res) => {
    const historical = res.gameData.flatMap(g => g.minesPos || []);
    const edgeMines = historical.filter(pos => pos[0] === 0 || pos[0] === GRID_SIZE-1 || pos[1] === 0 || pos[1] === GRID_SIZE-1).length;
    const edgeBias = historical.length ? edgeMines / historical.length : 0.1; // Default edge skew

    const tiles = document.querySelectorAll('.tile:not(.revealed)'); // Unrevealed
    tiles.forEach((tile, idx) => {
      const x = idx % GRID_SIZE; y = Math.floor(idx / GRID_SIZE);
      let probSafe = baseSafeProb;
      if (x === 0 || x === GRID_SIZE-1 || y === 0 || y === GRID_SIZE-1) {
        probSafe *= (1 - edgeBias); // Adjust for historical skew
      }
      // ML-lite: If data >50 rounds, weigh recent clusters (simplified)
      if (res.gameData.length > 50) {
        const recentMines = res.gameData.slice(-10).flatMap(g => g.minesPos || []);
        const nearMines = recentMines.filter(m => Math.abs(m[0]-x) + Math.abs(m[1]-y) <= 1).length;
        probSafe *= (1 - nearMines / 10 * 0.2); // Proximity penalty
      }

      // Overlay: Divine colors
      tile.style.position = 'relative';
      let overlay = tile.querySelector('.nyx-overlay');
      if (!overlay) {
        overlay = document.createElement('div');
        overlay.className = 'nyx-overlay';
        overlay.style.cssText = 'position:absolute;top:0;left:0;width:100%;height:100%;opacity:0.7;z-index:10;pointer-events:none;border-radius:4px;';
        tile.appendChild(overlay);
      }
      if (probSafe > 0.6) overlay.style.background = 'green'; // Safe
      else if (probSafe < 0.4) overlay.style.background = 'red'; // Bomb likely
      else overlay.style.background = 'yellow'; // Might be
      overlay.title = `Safe Prob: ${(probSafe*100).toFixed(1)}%`;
    });
  });
}

// Update data hoard
function updateData(reveal) {
  chrome.storage.local.get(['gameData'], (res) => {
    const data = res.gameData || [];
    const currentRound = data[data.length - 1];
    if (currentRound.minesPos) {
      currentRound.minesPos.push([reveal.x, reveal.y]);
    } else {
      currentRound.minesPos = [[reveal.x, reveal.y]];
    }
    if (reveal.isMine) currentRound.outcome = 'loss';
    chrome.storage.local.set({ gameData: data });
  });
}

// Cleanup on game end/crashout
window.addEventListener('beforeunload', () => {
  // Save final
});

// Init
initHooks();