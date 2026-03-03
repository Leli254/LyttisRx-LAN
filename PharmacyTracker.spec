# -*- mode: python ; coding: utf-8 -*-
import os
from PyInstaller.utils.hooks import collect_all, collect_submodules

# 1. Manual additions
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
    'PyQt5.sip',
    'PyQt5.QtWebEngineWidgets',
    'PyQt5.QtWebEngineCore',
]

# 2. Add submodules for passlib backends explicitly
hidden_imports += collect_submodules('passlib.handlers.argon2')

# 3. Clean collection for heavy hitters
# Note: Use 'argon2' instead of 'argon2_cffi' to fix the "not a package" warning
libs_to_collect = ['argon2', 'pandas', 'numpy', 'reportlab', 'structlog', 'cryptography']

for lib in libs_to_collect:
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
    hooksconfig={},
    runtime_hooks=[],
    excludes=['pytest'], # We installed it to satisfy build, but don't want it in the EXE
    win_no_prefer_redirects=False,
    win_private_assemblies=False,
    cipher=None,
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
    upx=True, # Note: PyInstaller will skip this on Linux anyway per your logs
    console=False, 
    disable_windowed_traceback=False,
    argv_emulation=False,
    target_arch=None,
    codesign_identity=None,
    entitlements_file=None,
    icon=['pharmacy-tracker.ico'] if os.path.exists('pharmacy-tracker.ico') else None,
)