document.addEventListener('DOMContentLoaded', () => {
  const exportBtn = document.getElementById('export');
  const clearBtn = document.getElementById('clear');
  const statsEl = document.getElementById('stats');

  function updateStats() {
    chrome.runtime.sendMessage({action: 'getData'}, (data) => {
      statsEl.textContent = `Rounds: ${data.length}`;
    });
  }

  exportBtn.addEventListener('click', () => {
    chrome.runtime.sendMessage({action: 'getData'}, (data) => {
      if (!data.length) return alert('No data yet, shadow-seeker.');
      let csv = 'Round,ClientSeed,ServerHash,Nonce,MinesPos,Outcome,Timestamp\n';
      data.forEach((round, i) => {
        csv += `${i+1},"${round.seeds.client}","${round.seeds.serverHash}",${round.seeds.nonce},"${JSON.stringify(round.minesPos)}","${round.outcome || ''}",${round.timestamp}\n`;
      });
      const blob = new Blob([csv], {type: 'text/csv'});
      const url = URL.createObjectURL(blob);
      chrome.downloads.download({url, filename: 'nyx_mines_data.csv', saveAs: true});
    });
  });

  clearBtn.addEventListener('click', () => {
    chrome.runtime.sendMessage({action: 'clearData'}, updateStats);
  });

  updateStats();
});