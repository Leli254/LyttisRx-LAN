import sys
import multiprocessing
import uvicorn
from PyQt5.QtWidgets import QApplication, QMainWindow
from PyQt5.QtWebEngineWidgets import QWebEngineView
from PyQt5.QtCore import QUrl
from app.main import app  # your FastAPI app


def start_backend():
    uvicorn.run(app, host="127.0.0.1", port=18902, log_level="error")


if __name__ == "__main__":
    multiprocessing.freeze_support()

    backend_process = multiprocessing.Process(
        target=start_backend, daemon=True)
    backend_process.start()

    # PyQt5 part
    qt_app = QApplication(sys.argv)
    window = QMainWindow()
    window.setWindowTitle("Pharmacy Inventory Tracker v1.0")
    window.resize(1280, 850)

    browser = QWebEngineView()
    browser.setUrl(QUrl("http://127.0.0.1:18902"))
    window.setCentralWidget(browser)

    window.show()

    # Clean up on close
    def on_close():
        backend_process.terminate()
        backend_process.join()

    window.closeEvent = lambda event: on_close() or event.accept()

    sys.exit(qt_app.exec_())
