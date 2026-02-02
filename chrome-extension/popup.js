// Subtitle Hider - Popup Script

let currentState = {
  visible: false,
  mode: 'blur',
  blurAmount: 10
};

// Send message to content script
async function sendMessage(message) {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab?.id) {
    try {
      return await chrome.tabs.sendMessage(tab.id, message);
    } catch (e) {
      console.log('Could not connect to content script:', e);
      return null;
    }
  }
  return null;
}

// Update UI based on state
function updateUI() {
  const toggleBtn = document.getElementById('toggleBtn');
  const modeButtons = document.querySelectorAll('.mode-btn');
  const blurSlider = document.getElementById('blurSlider');
  const blurValue = document.getElementById('blurValue');
  const blurSection = document.getElementById('blurSection');
  
  // Update toggle button
  if (currentState.visible) {
    toggleBtn.textContent = 'Hide Overlay';
    toggleBtn.classList.remove('show');
    toggleBtn.classList.add('hide');
  } else {
    toggleBtn.textContent = 'Show Overlay';
    toggleBtn.classList.remove('hide');
    toggleBtn.classList.add('show');
  }
  
  // Update mode buttons
  modeButtons.forEach(btn => {
    btn.classList.toggle('active', btn.dataset.mode === currentState.mode);
  });
  
  // Update blur slider
  blurSlider.value = currentState.blurAmount;
  blurValue.textContent = currentState.blurAmount + 'px';
  
  // Show/hide blur section based on mode
  blurSection.style.display = currentState.mode === 'blur' ? 'block' : 'none';
}

// Initialize
async function init() {
  // Get current state from content script
  const response = await sendMessage({ action: 'getState' });
  if (response) {
    currentState.visible = response.visible;
    if (response.state) {
      currentState.mode = response.state.mode || 'blur';
      currentState.blurAmount = response.state.blurAmount || 10;
    }
  }
  updateUI();
}

// Toggle button
document.getElementById('toggleBtn').addEventListener('click', async () => {
  const response = await sendMessage({ action: 'toggle' });
  if (response) {
    currentState.visible = response.visible;
    updateUI();
  }
});

// Mode buttons
document.querySelectorAll('.mode-btn').forEach(btn => {
  btn.addEventListener('click', async () => {
    currentState.mode = btn.dataset.mode;
    await sendMessage({ action: 'setMode', mode: currentState.mode });
    updateUI();
  });
});

// Blur slider
document.getElementById('blurSlider').addEventListener('input', async (e) => {
  currentState.blurAmount = parseInt(e.target.value);
  document.getElementById('blurValue').textContent = currentState.blurAmount + 'px';
  await sendMessage({ action: 'setBlur', amount: currentState.blurAmount });
});

// Initialize on load
init();
