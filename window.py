"""Celery Man's own window. server.py runs this as a separate process:

    python window.py http://localhost:4333/
"""
import signal
import sys
from pathlib import Path

from PySide6.QtCore import QEvent, Qt, QTimer, QUrl
from PySide6.QtGui import QKeySequence, QShortcut
from PySide6.QtWebEngineCore import (
    QWebEnginePage, QWebEnginePermission, QWebEngineProfile, QWebEngineSettings,
)
from PySide6.QtWebEngineWidgets import QWebEngineView
from PySide6.QtWidgets import QApplication

DATA = Path.home() / ".local/share/celeryman/window"


class Page(QWebEnginePage):
    """Shows Celery Man and nothing else."""

    def __init__(self, profile, home):
        super().__init__(profile)
        self.home = home
        self.permissionRequested.connect(self.decide)

    def ours(self, url):
        return (url.scheme(), url.host(), url.port()) == (
            self.home.scheme(), self.home.host(), self.home.port())

    def acceptNavigationRequest(self, url, _kind, _main_frame):
        return self.ours(url)

    def decide(self, permission):
        microphone = QWebEnginePermission.PermissionType.MediaAudioCapture
        if self.ours(permission.origin()) and permission.permissionType() == microphone:
            permission.grant()  # only asked for when the user clicks "Mic off"
        else:
            permission.deny()


class Window(QWebEngineView):
    def __init__(self, url):
        super().__init__()
        self.setWindowTitle("Celery Man")
        self.setContextMenuPolicy(Qt.ContextMenuPolicy.NoContextMenu)
        profile = QWebEngineProfile("celeryman", self)
        profile.setPersistentStoragePath(str(DATA))
        profile.setCachePath(str(DATA / "cache"))
        page = Page(profile, url)
        page.setParent(self)
        page.setBackgroundColor(Qt.GlobalColor.black)
        settings = page.settings()
        # Lets the computer speak first, before any click
        settings.setAttribute(QWebEngineSettings.WebAttribute.PlaybackRequiresUserGesture, False)
        settings.setAttribute(QWebEngineSettings.WebAttribute.FullScreenSupportEnabled, True)
        page.windowCloseRequested.connect(self.close)
        page.fullScreenRequested.connect(self.page_full_screen)
        self.setPage(page)
        QShortcut(QKeySequence("F11"), self, self.toggle)
        self.loadFinished.connect(self.tell_page)
        self.resize(1280, 720)
        self.load(url)

    def page_full_screen(self, request):
        request.accept()
        self.showFullScreen() if request.toggleOn() else self.showNormal()

    def tell_page(self, *_):
        # The page hides its "Full screen" button when it isn't needed.
        full = "true" if self.isFullScreen() else "false"
        self.page().runJavaScript(
            f"document.documentElement.classList.toggle('full-screen', {full})")

    def changeEvent(self, event):
        super().changeEvent(event)
        if event.type() == QEvent.Type.WindowStateChange:
            self.tell_page()

    def toggle(self):
        self.showNormal() if self.isFullScreen() else self.showFullScreen()


def main():
    app = QApplication(sys.argv[:1])
    app.setApplicationName("Celery Man")
    app.setDesktopFileName("celeryman")
    window = Window(QUrl(sys.argv[1]))
    window.showFullScreen()
    for sig in (signal.SIGINT, signal.SIGTERM):
        signal.signal(sig, lambda *_: window.close())
    tick = QTimer()  # Python only notices signals while it is running
    tick.timeout.connect(lambda: None)
    tick.start(250)
    code = app.exec()
    window.page().deleteLater()
    sys.exit(code)


if __name__ == "__main__":
    main()
