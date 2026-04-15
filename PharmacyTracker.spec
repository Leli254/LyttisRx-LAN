# -*- mode: python ; coding: utf-8 -*-
from PyInstaller.utils.hooks import collect_all, collect_submodules, collect_data_files

# ========================
# 1. COLLECT ALL DEPENDENCIES
# ========================

hiddenimports = [
    # FastAPI / Uvicorn Core
    'uvicorn.logging',
    'uvicorn.loops',
    'uvicorn.loops.auto',
    'uvicorn.protocols',
    'uvicorn.protocols.http',
    'uvicorn.protocols.http.auto',
    'uvicorn.lifespan',
    'uvicorn.lifespan.on',

    # Authentication & Security Plugins
    'passlib.handlers.argon2',          
    'passlib.handlers.bcrypt',
    '_argon2_cffi_backend',
    'argon2',

    # PyQt5 Core & WebEngine
    'PyQt5.sip',
    'PyQt5.QtWebEngineWidgets',
    'PyQt5.QtWebEngineCore',
]

# Standard static data files
datas = [
    ('frontend/dist', 'frontend/dist'),   # Your React frontend build
    ('icon.ico', '.'),                    # App icon (Taskbar/Shortcut)
    ('splash.png', '.'),                  # Splash image (Startup screen)
]

binaries = []

# Heavy package collection
for pkg in [
    'argon2_cffi',
    'argon2_cffi_bindings',
    'pandas',
    'numpy',
    'reportlab',
    'structlog',
    'passlib',
    'sqlalchemy',
    'pydantic',
    'python_jose',
]:
    tmp = collect_all(pkg)
    datas.extend(tmp[0])
    binaries.extend(tmp[1])
    hiddenimports.extend(tmp[2])

# Extra PyQt5 plugins
qt_plugins = collect_data_files('PyQt5.Qt5.plugins')
datas.extend(qt_plugins)

# ========================
# 2. ANALYSIS PHASE
# ========================

a = Analysis(
    ['run_desktop.py'],
    pathex=[],
    binaries=binaries,
    datas=datas,
    hiddenimports=hiddenimports,
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=[],
    noarchive=False,
    optimize=0,
)

pyz = PYZ(a.pure)

# ========================
# 3. EXECUTABLE & COLLECTION
# ========================

exe = EXE(
    pyz,
    a.scripts,
    [],
    exclude_binaries=True,
    name='PharmacyTracker',
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=True,
    console=False,                  
    disable_windowed_traceback=False,
    argv_emulation=False,
    target_arch=None,
    codesign_identity=None,
    entitlements_file=None,
    icon=['icon.ico'],
)

coll = COLLECT(
    exe,
    a.binaries,
    a.zipfiles,
    a.datas,
    strip=False,
    upx=True,
    upx_exclude=[],
    name='PharmacyTracker',
)