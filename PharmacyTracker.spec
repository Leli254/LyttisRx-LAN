# -*- mode: python ; coding: utf-8 -*-
import os
import sys
from PyInstaller.utils.hooks import collect_all

# 1. Collect all data and binaries for problematic libraries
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
    '_argon2_cffi_backend',
    'PyQt5.sip',
]

# Automate collection for massive libraries
for lib in ['argon2', 'argon2_cffi', 'argon2_cffi_bindings', 'pandas', 'numpy', 'reportlab', 'structlog']:
    tmp_ret = collect_all(lib)
    datas.extend(tmp_ret[0])
    binaries.extend(tmp_ret[1])
    hidden_imports.extend(tmp_ret[2])

block_cipher = None

a = Analysis(
    ['run_desktop.py'],
    pathex=[],
    binaries=binaries,
    datas=datas,
    hiddenimports=hidden_imports,
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=[],
    win_no_prefer_redirects=False,
    win_private_assemblies=False,
    cipher=block_cipher,
    noarchive=False,
)

pyz = PYZ(a.pure, a.zipped_data, cipher=block_cipher)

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
    upx_exclude=[],
    runtime_tmpdir=None,
    console=False,  # Set to True for debugging logs, False for production
    disable_windowed_traceback=False,
    argv_emulation=False,
    target_arch=None,
    codesign_identity=None,
    entitlements_file=None,
    icon=['pharmacy-tracker.ico'] if os.path.exists('pharmacy-tracker.ico') else None,
)