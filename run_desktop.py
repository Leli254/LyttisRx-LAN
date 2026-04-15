import sys
import os
import ctypes
import multiprocessing
import time
import socket
from pathlib import Path

from PyQt5.QtCore import Qt, QUrl
from PyQt5.QtWidgets import QApplication, QMainWindow, QMessageBox, QFileDialog
from PyQt5.QtWebEngineWidgets import QWebEngineView, QWebEngineProfile, QWebEnginePage

# --- CONFIGURATION ---
HOST = "127.0.0.1"
PORT = 18902

# ✅ CROSS-PLATFORM PATH LOGIC
if os.name == 'nt':  # Windows
    appdata = os.getenv('APPDATA')
    LICENSE_DIR = Path(appdata) / \
        "LyttisRx" if appdata else Path.home() / ".lyttisrx"
else:  # Linux / macOS
    LICENSE_DIR = Path.home() / ".config" / "LyttisRx"

# Fix for QtWebEngine OpenGL Context errors
QApplication.setAttribute(Qt.AA_ShareOpenGLContexts)

# --- PERSISTENT & OS-AWARE DOWNLOAD MANAGER ---


class DownloadManager:
    def __init__(self):
        self.active_downloads = {}

    def get_default_save_path(self, filename):
        home = Path.home()
        downloads_path = home / "Downloads"
        if not downloads_path.exists():
            return str(home / filename)
        return str(downloads_path / filename)

    def handle_download(self, download_item):
        suggested_filename = download_item.suggestedFileName()
        default_full_path = self.get_default_save_path(suggested_filename)

        path, _ = QFileDialog.getSaveFileName(
            None,
            "Save DDA Register PDF",
            default_full_path,
            "PDF Files (*.pdf)"
        )

        if path:
            item_id = id(download_item)
            self.active_downloads[item_id] = download_item
            download_item.finished.connect(lambda: self.cleanup(item_id))
            download_item.setPath(path)
            download_item.accept()
        else:
            download_item.cancel()

    def cleanup(self, item_id):
        if item_id in self.active_downloads:
            del self.active_downloads[item_id]


dl_manager = DownloadManager()


class CustomWebPage(QWebEnginePage):
    def createWindow(self, _type):
        return self


def run_api():
    import uvicorn
    from app.main import app

    log_config = {
        "version": 1,
        "disable_existing_loggers": False,
        "formatters": {
            "default": {
                "()": "uvicorn.logging.DefaultFormatter",
                "fmt": "%(levelprefix)s %(message)s",
                "use_colors": False,
            },
        },
        "handlers": {
            "default": {
                "formatter": "default",
                "class": "logging.StreamHandler",
                "stream": "ext://sys.stderr",
            },
        },
        "loggers": {
            "uvicorn": {"handlers": ["default"], "level": "ERROR"},
        },
    }

    uvicorn.run(app, host=HOST, port=PORT, log_config=log_config, reload=False)


def is_server_ready(host, port, timeout=30):
    start_time = time.time()
    while time.time() - start_time < timeout:
        try:
            with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
                if sock.connect_ex((host, port)) == 0:
                    return True
        except:
            pass
        time.sleep(0.5)
    return False


if __name__ == "__main__":
    # Required for PyInstaller + Multiprocessing
    multiprocessing.freeze_support()

    qt_app = QApplication(sys.argv)

    # Start the FastAPI Backend
    backend_process = multiprocessing.Process(target=run_api, daemon=True)
    backend_process.start()

    # Wait for the server to be healthy
    if not is_server_ready(HOST, PORT):
        QMessageBox.critical(None, "Startup Error",
                             "The LyttisRx backend failed to start.")
        sys.exit(1)

    # Main UI Window
    window = QMainWindow()
    window.setWindowTitle("LyttisRx")
    window.resize(1280, 850)

    browser = QWebEngineView()

    # Configure the Profile
    profile = QWebEngineProfile.defaultProfile()
    profile.downloadRequested.connect(dl_manager.handle_download)

    profile.setHttpUserAgent(
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36")
    profile.clearHttpCache()

    page = CustomWebPage(browser)
    browser.setPage(page)

    browser.setUrl(QUrl(f"http://{HOST}:{PORT}"))
    window.setCentralWidget(browser)
    window.show()

    def on_quit():
        if backend_process.is_alive():
            backend_process.terminate()

    window.closeEvent = lambda event: on_quit() or event.accept()
    sys.exit(qt_app.exec_())
