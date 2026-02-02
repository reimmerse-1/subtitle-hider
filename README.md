# Subtitle Hider

A tool for hiding hard-coded (burned-in) subtitles on videos. Available as both a **desktop application** (macOS) and a **Chrome extension**.

> Fork of [Bennycopter/subtitle-hider](https://github.com/Bennycopter/subtitle-hider)

## Why?

Some videos have subtitles burned directly into the video that can't be turned off. This tool lets you cover them with a draggable, resizable overlay so you can watch without distractions.

---

## Chrome Extension

The Chrome extension works on any website with video content (YouTube, Netflix, streaming sites, etc.).

### Features

- **Blur, black, or white overlay modes** - choose what works best for your video
- **Adjustable blur intensity** - fine-tune the blur amount
- **Draggable and resizable** - position the overlay exactly where you need it
- **Works in fullscreen** - the overlay follows the video into fullscreen mode
- **Remembers position** - your settings persist across sessions
- **Click to peek** - click and hold to temporarily see through the overlay
- **Reveal mode** - press `H` to show a red border marking the covered area

### Installation

1. **Download the extension**
   
   Open Terminal and run:
   ```bash
   git clone https://github.com/reimmerse-1/subtitle-hider.git
   ```

2. **Open Chrome Extensions page**
   
   - Open Google Chrome
   - Type `chrome://extensions` in the address bar and press Enter

3. **Enable Developer Mode**
   
   - Find the "Developer mode" toggle in the top-right corner
   - Turn it ON

4. **Load the extension**
   
   - Click the "Load unpacked" button (top-left area)
   - Navigate to the folder you downloaded and select the `chrome-extension` folder inside it
   - Click "Select" or "Open"

5. **Pin the extension (optional)**
   
   - Click the puzzle piece icon in Chrome's toolbar
   - Find "Subtitle Hider" and click the pin icon

### How to Use

1. Go to any webpage with a video
2. Click the Subtitle Hider extension icon in your toolbar
3. Click "Show Overlay"
4. Drag the overlay to cover the subtitles
5. Resize by dragging the edges or corners
6. Right-click the overlay for more options

### Controls

| Action | How |
|--------|-----|
| Move overlay | Drag the center |
| Resize | Drag edges or corners |
| Peek through | Click (without dragging) |
| Reveal mode | Press `H` |
| Change mode/hide | Right-click |

---

## Desktop Application (macOS)

A native macOS application with system-level blur effects.

### Features

- **Native macOS blur** - uses the system vibrancy effect
- **Always on top** - stays above all windows
- **Remembers size and position** - persists across sessions
- **Minimal UI** - instructions only show when focused

### Requirements

- macOS
- Python 3
- PySide6
- PyObjC (for native blur effects)

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/reimmerse-1/subtitle-hider.git
   cd subtitle-hider
   ```

2. **Install dependencies**
   ```bash
   pip install PySide6 pyobjc
   ```

3. **Run the application**
   ```bash
   python main.py
   ```

### How to Use

1. Run the application
2. Drag the window to cover the subtitles on your video
3. Resize using the corner grips
4. Click away to hide the instructions
5. The window stays on top of everything

### Controls

| Action | How |
|--------|-----|
| Move | Drag the window |
| Resize | Drag corners |
| Temporarily hide | Click without dragging |
| Reveal mode | Press `H` |
| Quit | Press `Q` or right-click > Quit |

---

## License

MIT License - see the [LICENSE](LICENSE) file for details.
