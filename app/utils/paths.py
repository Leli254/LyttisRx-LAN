import os
import sys
import platform


def get_app_data_folder():
    """
    Returns the OS-specific writable directory for application data.
    - Windows: %LOCALAPPDATA%/PharmacyTracker
    - macOS: ~/Library/Application Support/PharmacyTracker
    - Linux: ~/.local/share/pharmacy-tracker (XDG standard)
    """
    app_name = "PharmacyTracker"

    # 1. Handle development mode (not bundled)
    if not getattr(sys, 'frozen', False):
        return os.path.abspath(os.getcwd())

    # 2. Handle Bundled/Installed mode
    system = platform.system()

    if system == "Windows":
        base_dir = os.environ.get(
            "LOCALAPPDATA", os.path.expanduser("~\\AppData\\Local"))
    elif system == "Darwin":  # macOS
        base_dir = os.path.expanduser("~/Library/Application Support")
    else:  # Linux and others
        base_dir = os.environ.get(
            "XDG_DATA_HOME", os.path.expanduser("~/.local/share"))
        app_name = app_name.lower().replace(" ", "-")

    target_dir = os.path.join(base_dir, app_name)

    # Ensure the directory exists
    if not os.path.exists(target_dir):
        os.makedirs(target_dir, exist_ok=True)

    return target_dir


def get_resource_path(relative_path):
    """
    Get absolute path to resource, works for dev and for PyInstaller
    """
    if hasattr(sys, '_MEIPASS'):
        # PyInstaller creates a temp folder and stores path in _MEIPASS
        return os.path.join(sys._MEIPASS, relative_path)
    return os.path.join(os.path.abspath("."), relative_path)
