// Subtitle Hider - Content Script
// Injects a draggable, resizable blur overlay to hide subtitles

(function() {
  'use strict';

  const STORAGE_KEY = 'subtitleHiderState';
  const OVERLAY_ID = 'subtitle-hider-overlay';
  
  let overlay = null;
  let isVisible = false;
  let isDragging = false;
  let isResizing = false;
  let isRevealed = false;
  let hasDragged = false; // Track if mouse moved during click
  let currentHandle = null;
  let startX, startY, startWidth, startHeight, startLeft, startTop;

  // Default state
  const defaultState = {
    width: 400,
    height: 80,
    left: window.innerWidth / 2 - 200,
    top: window.innerHeight - 150,
    mode: 'blur', // 'blur', 'black', 'white'
    blurAmount: 10
  };

  let state = { ...defaultState };

  // Load saved state from storage
  function loadState() {
    return new Promise((resolve) => {
      try {
        if (chrome.storage && chrome.storage.local) {
          chrome.storage.local.get([STORAGE_KEY], (result) => {
            if (chrome.runtime.lastError) {
              // Fallback to localStorage on error
              loadFromLocalStorage();
              resolve();
              return;
            }
            if (result && result[STORAGE_KEY]) {
              state = { ...defaultState, ...result[STORAGE_KEY] };
            }
            resolve();
          });
        } else {
          loadFromLocalStorage();
          resolve();
        }
      } catch (e) {
        loadFromLocalStorage();
        resolve();
      }
    });
  }

  function loadFromLocalStorage() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        state = { ...defaultState, ...JSON.parse(saved) };
      }
    } catch (e) {}
  }

  // Save state to storage
  function saveState() {
    try {
      if (chrome.storage && chrome.storage.local) {
        chrome.storage.local.set({ [STORAGE_KEY]: state }).catch(() => {
          // Fallback to localStorage if chrome.storage fails
          localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        });
      } else {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      }
    } catch (e) {
      // Fallback to localStorage
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch (e2) {}
    }
  }

  // Create the overlay element
  function createOverlay() {
    if (document.getElementById(OVERLAY_ID)) {
      overlay = document.getElementById(OVERLAY_ID);
      return;
    }

    overlay = document.createElement('div');
    overlay.id = OVERLAY_ID;
    overlay.innerHTML = `
      <div class="subtitle-hider-content">
        <div class="subtitle-hider-instructions">
          Drag to move | Drag edges to resize | Click to peek | H to reveal | Right-click for options
        </div>
      </div>
      <div class="subtitle-hider-border subtitle-hider-border-top"></div>
      <div class="subtitle-hider-border subtitle-hider-border-bottom"></div>
      <div class="subtitle-hider-border subtitle-hider-border-left"></div>
      <div class="subtitle-hider-border subtitle-hider-border-right"></div>
      <div class="subtitle-hider-handle subtitle-hider-handle-n"></div>
      <div class="subtitle-hider-handle subtitle-hider-handle-s"></div>
      <div class="subtitle-hider-handle subtitle-hider-handle-e"></div>
      <div class="subtitle-hider-handle subtitle-hider-handle-w"></div>
      <div class="subtitle-hider-handle subtitle-hider-handle-nw"></div>
      <div class="subtitle-hider-handle subtitle-hider-handle-ne"></div>
      <div class="subtitle-hider-handle subtitle-hider-handle-sw"></div>
      <div class="subtitle-hider-handle subtitle-hider-handle-se"></div>
    `;

    document.body.appendChild(overlay);
    
    applyState();
    setupEventListeners();
  }

  // Apply current state to overlay
  function applyState() {
    if (!overlay) return;
    
    overlay.style.width = state.width + 'px';
    overlay.style.height = state.height + 'px';
    overlay.style.left = state.left + 'px';
    overlay.style.top = state.top + 'px';

    // Apply mode
    overlay.classList.remove('mode-blur', 'mode-black', 'mode-white');
    overlay.classList.add('mode-' + state.mode);
    
    if (state.mode === 'blur') {
      overlay.style.backdropFilter = `blur(${state.blurAmount}px)`;
      overlay.style.webkitBackdropFilter = `blur(${state.blurAmount}px)`;
    } else {
      overlay.style.backdropFilter = 'none';
      overlay.style.webkitBackdropFilter = 'none';
    }
  }

  // Setup all event listeners
  function setupEventListeners() {
    // Drag handling
    overlay.addEventListener('mousedown', onMouseDown);
    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);

    // Context menu
    overlay.addEventListener('contextmenu', onContextMenu);

    // Show/hide instructions on hover
    overlay.addEventListener('mouseenter', () => {
      overlay.classList.add('show-instructions');
    });
    overlay.addEventListener('mouseleave', () => {
      overlay.classList.remove('show-instructions');
    });

    // Handle fullscreen changes
    document.addEventListener('fullscreenchange', onFullscreenChange);
    document.addEventListener('webkitfullscreenchange', onFullscreenChange);

    // Keyboard shortcut for reveal mode (H key)
    document.addEventListener('keydown', onKeyDown);
  }

  // Handle keyboard shortcuts
  function onKeyDown(e) {
    // Only respond to H key when overlay is visible
    if (!isVisible) return;
    
    // Don't trigger if user is typing in an input field
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable) {
      return;
    }

    if (e.key === 'h' || e.key === 'H') {
      toggleReveal();
    }
  }

  // Toggle reveal mode (transparent center with red border)
  function toggleReveal() {
    isRevealed = !isRevealed;
    if (overlay) {
      overlay.classList.toggle('revealed', isRevealed);
    }
  }

  // Temporarily hide the overlay (on click without drag)
  function peekThrough() {
    if (overlay && !isRevealed) {
      overlay.classList.add('peeking');
    }
  }

  // Stop peeking
  function stopPeeking() {
    if (overlay) {
      overlay.classList.remove('peeking');
    }
  }

  function onMouseDown(e) {
    if (e.button !== 0) return; // Only left click

    const handle = e.target.closest('.subtitle-hider-handle');
    
    hasDragged = false; // Reset drag tracking
    
    if (handle) {
      // Resizing
      isResizing = true;
      currentHandle = handle.className.split('subtitle-hider-handle-')[1];
    } else if (e.target.closest('.subtitle-hider-content') || e.target === overlay) {
      // Dragging
      isDragging = true;
      // Start peeking immediately on mousedown
      peekThrough();
    }

    startX = e.clientX;
    startY = e.clientY;
    startWidth = state.width;
    startHeight = state.height;
    startLeft = state.left;
    startTop = state.top;

    e.preventDefault();
  }

  function onMouseMove(e) {
    if (!isDragging && !isResizing) return;

    const deltaX = e.clientX - startX;
    const deltaY = e.clientY - startY;

    // Check if mouse has moved enough to count as a drag (threshold of 3px)
    if (Math.abs(deltaX) > 3 || Math.abs(deltaY) > 3) {
      hasDragged = true;
      // Stop peeking once we start actually dragging
      stopPeeking();
    }

    if (isDragging) {
      state.left = Math.max(0, Math.min(window.innerWidth - state.width, startLeft + deltaX));
      state.top = Math.max(0, Math.min(window.innerHeight - state.height, startTop + deltaY));
    } else if (isResizing) {
      const minSize = 50;

      switch (currentHandle) {
        case 'e':
          state.width = Math.max(minSize, startWidth + deltaX);
          break;
        case 'w':
          state.width = Math.max(minSize, startWidth - deltaX);
          state.left = startLeft + (startWidth - state.width);
          break;
        case 's':
          state.height = Math.max(minSize, startHeight + deltaY);
          break;
        case 'n':
          state.height = Math.max(minSize, startHeight - deltaY);
          state.top = startTop + (startHeight - state.height);
          break;
        case 'se':
          state.width = Math.max(minSize, startWidth + deltaX);
          state.height = Math.max(minSize, startHeight + deltaY);
          break;
        case 'sw':
          state.width = Math.max(minSize, startWidth - deltaX);
          state.left = startLeft + (startWidth - state.width);
          state.height = Math.max(minSize, startHeight + deltaY);
          break;
        case 'ne':
          state.width = Math.max(minSize, startWidth + deltaX);
          state.height = Math.max(minSize, startHeight - deltaY);
          state.top = startTop + (startHeight - state.height);
          break;
        case 'nw':
          state.width = Math.max(minSize, startWidth - deltaX);
          state.left = startLeft + (startWidth - state.width);
          state.height = Math.max(minSize, startHeight - deltaY);
          state.top = startTop + (startHeight - state.height);
          break;
      }
    }

    applyState();
  }

  function onMouseUp() {
    // Stop peeking when mouse is released
    stopPeeking();
    
    if (isDragging || isResizing) {
      saveState();
    }
    isDragging = false;
    isResizing = false;
    currentHandle = null;
  }

  function onContextMenu(e) {
    e.preventDefault();
    showContextMenu(e.clientX, e.clientY);
  }

  function showContextMenu(x, y) {
    // Remove any existing context menu
    const existing = document.querySelector('.subtitle-hider-context-menu');
    if (existing) existing.remove();

    const menu = document.createElement('div');
    menu.className = 'subtitle-hider-context-menu';
    menu.innerHTML = `
      <div class="subtitle-hider-menu-item" data-action="reveal">
        ${isRevealed ? '✓ ' : ''}Reveal (H)
      </div>
      <div class="subtitle-hider-menu-separator"></div>
      <div class="subtitle-hider-menu-item" data-action="blur">
        ${state.mode === 'blur' ? '✓ ' : ''}Blur
      </div>
      <div class="subtitle-hider-menu-item" data-action="black">
        ${state.mode === 'black' ? '✓ ' : ''}Black
      </div>
      <div class="subtitle-hider-menu-item" data-action="white">
        ${state.mode === 'white' ? '✓ ' : ''}White
      </div>
      <div class="subtitle-hider-menu-separator"></div>
      <div class="subtitle-hider-menu-item" data-action="blur-less">Blur Less</div>
      <div class="subtitle-hider-menu-item" data-action="blur-more">Blur More</div>
      <div class="subtitle-hider-menu-separator"></div>
      <div class="subtitle-hider-menu-item" data-action="hide">Hide Overlay</div>
    `;

    menu.style.left = x + 'px';
    menu.style.top = y + 'px';

    document.body.appendChild(menu);

    // Handle menu clicks
    menu.addEventListener('click', (e) => {
      const item = e.target.closest('.subtitle-hider-menu-item');
      if (!item) return;

      const action = item.dataset.action;
      
      switch (action) {
        case 'reveal':
          toggleReveal();
          break;
        case 'blur':
        case 'black':
        case 'white':
          state.mode = action;
          break;
        case 'blur-less':
          state.blurAmount = Math.max(1, state.blurAmount - 3);
          break;
        case 'blur-more':
          state.blurAmount = Math.min(30, state.blurAmount + 3);
          break;
        case 'hide':
          hideOverlay();
          break;
      }

      applyState();
      saveState();
      menu.remove();
    });

    // Close menu on outside click
    setTimeout(() => {
      document.addEventListener('click', function closeMenu(e) {
        if (!menu.contains(e.target)) {
          menu.remove();
          document.removeEventListener('click', closeMenu);
        }
      });
    }, 0);
  }

  // Handle fullscreen - move overlay into fullscreen element
  function onFullscreenChange() {
    const fullscreenElement = document.fullscreenElement || document.webkitFullscreenElement;
    
    if (fullscreenElement && overlay && isVisible) {
      // Move overlay into fullscreen element
      fullscreenElement.appendChild(overlay);
      overlay.style.position = 'fixed';
    } else if (overlay && isVisible) {
      // Move overlay back to body
      document.body.appendChild(overlay);
      overlay.style.position = 'fixed';
    }
  }

  // Public API
  function showOverlay() {
    if (!overlay) {
      createOverlay();
    }
    overlay.classList.add('visible');
    isVisible = true;
  }

  function hideOverlay() {
    if (overlay) {
      overlay.classList.remove('visible');
    }
    isVisible = false;
  }

  function toggleOverlay() {
    if (isVisible) {
      hideOverlay();
    } else {
      showOverlay();
    }
  }

  // Listen for messages from popup
  chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    switch (request.action) {
      case 'toggle':
        toggleOverlay();
        sendResponse({ visible: isVisible });
        break;
      case 'show':
        showOverlay();
        sendResponse({ visible: true });
        break;
      case 'hide':
        hideOverlay();
        sendResponse({ visible: false });
        break;
      case 'getState':
        sendResponse({ visible: isVisible, state: state });
        break;
      case 'setMode':
        state.mode = request.mode;
        applyState();
        saveState();
        sendResponse({ success: true });
        break;
      case 'setBlur':
        state.blurAmount = request.amount;
        applyState();
        saveState();
        sendResponse({ success: true });
        break;
    }
    return true;
  });

  // Initialize
  loadState().then(() => {
    // Don't auto-show, wait for user to click extension icon
  });

})();
