import sys
from PySide6.QtWidgets import QApplication, QWidget, QSizeGrip, QMenu, QLabel, QVBoxLayout, QGraphicsDropShadowEffect, QSizePolicy
from PySide6.QtCore import Qt, QPoint, QEvent, QSettings, QSize
from PySide6.QtGui import QCursor, QIcon, QPixmap, QPainter, QColor

# Import macOS specific libraries for native blur
try:
    from Cocoa import NSVisualEffectView, NSView
    from objc import objc_object
    HAS_COCOA = True
except ImportError:
    HAS_COCOA = False

class DraggableBlurWindow(QWidget):
    def __init__(self):
        super(DraggableBlurWindow, self).__init__()

        # Load settings
        self.settings = QSettings("SubtitleHider", "DraggableBlurWindow")
        self.resize(self.settings.value("size", QSize(800, 400)))
        previous_position = self.settings.value("pos", False)
        if previous_position:
            self.move(previous_position)
        # Default background color
        self.bg_color = self.settings.value("background-color", QColor(0, 0, 0, 0))
        self.text_color = self.settings.value("text-color", "black")
        self.always_hide_instructions = self.settings.value("always-hide-instructions", "false")
        self.always_hide_grips = self.settings.value("always-hide-grips", "false")
        self.always_hide_instructions = string_to_bool(self.always_hide_instructions)
        self.always_hide_grips = string_to_bool(self.always_hide_grips)

        # Set window attributes
        self.setWindowFlags(Qt.WindowStaysOnTopHint | Qt.FramelessWindowHint)
        self.setWindowIcon(QIcon('icon.ico'))

        # Set a transparent background
        self.setAttribute(Qt.WA_TranslucentBackground)

        # Variables for dragging
        self.is_dragging = False
        self.drag_position = QPoint()

        # Reveal state (showing border with transparent center)
        self.is_revealed = False
        self.border_width = 20
        self.effect_view = None  # Store reference to macOS blur effect view

        # Initialize grips for resizing
        self.gripSize = 16
        self.grips = []
        for i in range(4):
            grip = QSizeGrip(self)
            grip.resize(self.gripSize, self.gripSize)
            self.grips.append(grip)

        # Create a layout and add it to this widget
        layout = QVBoxLayout(self)

        # Add text label
        self.text_label = QLabel("""
            Click+drag middle to <strong>move</strong><br>
            Click+drag corners to <strong>resize</strong><br>
            Click without dragging to <strong>temporarily hide</strong><br>
            Right-click to <strong>change color</strong> or <strong>close</strong>
        """, self)
        self.text_label.setAlignment(Qt.AlignCenter)  # Center the text inside the label
        self.text_label.setAttribute(Qt.WA_TransparentForMouseEvents)
        layout.addWidget(self.text_label, alignment=Qt.AlignCenter)  # Center the label in the layout
        self.setLayout(layout)
        self.text_label.setSizePolicy(QSizePolicy.Ignored, QSizePolicy.Ignored)
        self.text_label.setStyleSheet("color: "+self.text_color+";")

        # Give the text label a blur
        effect = QGraphicsDropShadowEffect(self)
        effect.setBlurRadius(0)
        effect.setColor(QColor("#FFFFFF"))
        effect.setOffset(1, 0)
        self.text_label.setGraphicsEffect(effect)

        self.hideTipsAndGrips()
        self.showTipsAndGrips()

    def showEvent(self, event):
        super(DraggableBlurWindow, self).showEvent(event)
        # Apply native macOS blur effect
        if HAS_COCOA:
            self.apply_macos_blur()
        else:
            print("Cocoa not available, blur effect disabled")

    def apply_macos_blur(self):
        try:
            from ctypes import c_void_p, c_int64
            from Cocoa import NSApp, NSVisualEffectView, NSVisualEffectBlendingModeBehindWindow, NSVisualEffectMaterialHUDWindow
            import objc

            # Get the NSView from the window ID
            win_id = int(self.winId())
            nsview_ptr = c_void_p(win_id)
            nsview = objc.objc_object(c_void_p=nsview_ptr)

            # Get the window
            nswindow = nsview.window()

            if nswindow:
                # Create a visual effect view
                content_view = nswindow.contentView()
                frame = content_view.frame()

                self.effect_view = NSVisualEffectView.alloc().initWithFrame_(frame)
                self.effect_view.setAutoresizingMask_(18)  # NSViewWidthSizable | NSViewHeightSizable
                self.effect_view.setBlendingMode_(0)  # NSVisualEffectBlendingModeWithinWindow (0) - blur without tinting
                self.effect_view.setMaterial_(1)  # NSVisualEffectMaterialLight (1) - light blur material
                self.effect_view.setState_(1)  # NSVisualEffectStateActive

                # Add to window
                content_view.addSubview_positioned_relativeTo_(self.effect_view, 1, None)  # NSWindowBelow

                print("Native macOS blur applied successfully")
        except Exception as e:
            print(f"Failed to apply native blur: {e}")
            import traceback
            traceback.print_exc()

    def resizeEvent(self, event):
        super(DraggableBlurWindow, self).resizeEvent(event)
        rect = self.rect()
        # Set the positions for each grip
        self.grips[0].move(0, 0)  # Top left
        self.grips[1].move(rect.right() - self.gripSize, 0)  # Top right
        self.grips[2].move(rect.right() - self.gripSize, rect.bottom() - self.gripSize)  # Bottom right
        self.grips[3].move(0, rect.bottom() - self.gripSize)  # Bottom left

    def mousePressEvent(self, event):
        # Start dragging on left mouse button press
        if event.button() == Qt.LeftButton:
            self.is_dragging = True
            self.drag_position = QCursor.pos() - self.frameGeometry().topLeft()
            self.setWindowOpacity(0)

    def mouseMoveEvent(self, event):
        # Drag the window while the left button is pressed
        if self.is_dragging:
            self.setWindowOpacity(1)
            self.move(QCursor.pos() - self.drag_position)

    def mouseReleaseEvent(self, event):
        # Stop dragging on mouse button release
        if event.button() == Qt.LeftButton:
            self.is_dragging = False
            self.setWindowOpacity(1)

    def keyPressEvent(self, event):
        # Handle keyboard shortcuts
        if event.key() == Qt.Key_H:
            self.toggleReveal()
        elif event.key() == Qt.Key_Q:
            self.close()
        else:
            super().keyPressEvent(event)

    def toggleReveal(self):
        # Toggle reveal mode - shows border with transparent center
        self.is_revealed = not self.is_revealed
        if self.is_revealed:
            # Ensure transparent background is enabled
            self.setAttribute(Qt.WA_TranslucentBackground, True)
            # Hide text and grips when in reveal mode
            self.text_label.hide()
            for grip in self.grips:
                grip.hide()
            # Hide the macOS blur effect
            if self.effect_view:
                self.effect_view.setHidden_(True)
        else:
            # Show text and grips when exiting reveal mode
            self.showTipsAndGrips()
            for grip in self.grips:
                grip.show()
            # Show the macOS blur effect
            if self.effect_view:
                self.effect_view.setHidden_(False)
        self.update()
        self.repaint()  # Force immediate repaint

    def contextMenuEvent(self, event):
        context_menu = QMenu(self)

        reveal_action = context_menu.addAction("Reveal (H)")
        quit_action = context_menu.addAction("Quit (Q)")

        action = context_menu.exec(event.globalPos())

        if action == reveal_action:
            self.toggleReveal()
        elif action == quit_action:
            self.close()

    def event(self, event):
        # Window focus
        if event.type() == QEvent.WindowActivate:
            self.showTipsAndGrips()
        # Window loses focus
        elif event.type() == QEvent.WindowDeactivate:
            self.hideTipsAndGrips()
        return super(DraggableBlurWindow, self).event(event)

    def showTipsAndGrips(self):
        if self.always_hide_instructions == False:
            self.text_label.show()
        if self.always_hide_grips == False:
            for grip in self.grips:
                grip.setStyleSheet("")

    def hideTipsAndGrips(self):
        self.text_label.hide()
        for grip in self.grips:
            grip.setStyleSheet("background-color: rgba(0, 0, 0, 0);")  # Fully transparent

    def paintEvent(self, event):
        painter = QPainter(self)
        painter.setCompositionMode(QPainter.CompositionMode_Source)

        if self.is_revealed:
            # Draw transparent center with visible border
            painter.fillRect(self.rect(), QColor(0, 0, 0, 0))

            # Draw border - bright red for visibility
            painter.setCompositionMode(QPainter.CompositionMode_SourceOver)
            painter.setPen(Qt.NoPen)
            painter.setBrush(QColor(255, 0, 0, 255))  # Bright red border

            rect = self.rect()
            # Draw top border
            painter.drawRect(0, 0, rect.width(), self.border_width)
            # Draw bottom border
            painter.drawRect(0, rect.height() - self.border_width, rect.width(), self.border_width)
            # Draw left border
            painter.drawRect(0, 0, self.border_width, rect.height())
            # Draw right border
            painter.drawRect(rect.width() - self.border_width, 0, self.border_width, rect.height())
        else:
            # Normal mode - fill with background color
            painter.fillRect(self.rect(), self.bg_color)

        painter.end()

        # Call the default paint event to draw the widgets
        super().paintEvent(event)

    def closeEvent(self, event):
        self.settings.setValue("size", self.size())
        self.settings.setValue("pos", self.pos())
        self.settings.setValue("background-color", self.bg_color)
        self.settings.setValue("text-color", self.text_color)
        self.settings.setValue("always-hide-instructions", self.always_hide_instructions)
        self.settings.setValue("always-hide-grips", self.always_hide_grips)
        super().closeEvent(event)

def string_to_bool(s):
    if isinstance(s, bool):
        return s
    if s.lower() == "true":
        return True
    elif s.lower() == "false":
        return False
    else:
        raise ValueError("Input must be 'true' or 'false'")

if __name__ == '__main__':
    app = QApplication(sys.argv)
    window = DraggableBlurWindow()
    window.show()
    sys.exit(app.exec())
