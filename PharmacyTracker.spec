# -*- mode: python ; coding: utf-8 -*-
import os
from PyInstaller.utils.hooks import collect_all

datas = [('frontend/dist', 'frontend/dist')]
binaries = []
hidden_imports = [
    'uvicorn.logging',
    'uvicorn.loops',
    'uvicorn.loops.auto',
    'uvicorn.protocols',
    'uvicorn.protocols.http',
    'uvicorn.protocols.http.auto',
    'uvicorn.lifespan',
    'uvicorn.lifespan.on',
    'pydantic_core',
    'passlib.handlers.argon2',
    'PyQt5.sip',
    'PyQt5.QtWebEngineWidgets',
]

# Automate collection for libraries with dynamic C-extensions
for lib in ['argon2', 'argon2_cffi', 'argon2_cffi_bindings', 'pandas', 'numpy', 'reportlab', 'structlog']:
    tmp_ret = collect_all(lib)
    datas.extend(tmp_ret[0])
    binaries.extend(tmp_ret[1])
    hidden_imports.extend(tmp_ret[2])

a = Analysis(
    ['run_desktop.py'],
    pathex=[],
    binaries=binaries,
    datas=datas,
    hiddenimports=hidden_imports,
    hookspath=[],
    runtime_hooks=[],
    excludes=[],
    win_no_prefer_redirects=False,
    win_private_assemblies=False,
    noarchive=False,
)

pyz = PYZ(a.pure, a.zipped_data)

exe = EXE(
    pyz,
    a.scripts,
    a.binaries,
    a.zipfiles,
    a.datas,
    [],
    name='PharmacyTracker',
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=True,
    console=False,
    disable_windowed_traceback=False,
    icon=['pharmacy-tracker.ico'] if os.path.exists('pharmacy-tracker.ico') else None,
)