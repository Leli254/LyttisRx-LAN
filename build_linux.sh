#!/bin/bash
set -e

# --- 0. Setup and Versioning ---
read -p "Enter the version number (e.g., 1.0.34): " VERSION
if [ -z "$VERSION" ]; then
    echo "Version cannot be empty. Exiting."
    exit 1
fi

APP_NAME="lyttisrx"
# Ensure directory structure exists
mkdir -p dist/linux

echo "--- 1. Building React Frontend ---"
cd frontend
npm install --legacy-peer-deps
npm run build
cd ..

echo "--- 2. Building Python Application Folder ---"
pip install -r requirements.txt
# Ensure build requirements are met
pip install pyinstaller pillow argon2-cffi

# Clean previous builds
rm -rf build dist/PharmacyTracker

# Run PyInstaller using the updated .spec file
# This creates the 'dist/PharmacyTracker' folder (OneDir)
python3 -m PyInstaller --clean PharmacyTracker.spec

if [ ! -d "dist/PharmacyTracker" ]; then
    echo "ERROR: PyInstaller build failed. Folder dist/PharmacyTracker not found."
    exit 1
fi

echo "--- 3. Preparing Debian Structure ---"
rm -rf deb-root
# We use /opt for the application bundle and /usr/bin for the launcher
mkdir -p deb-root/opt/$APP_NAME
mkdir -p deb-root/usr/bin 
mkdir -p deb-root/usr/share/applications 
mkdir -p deb-root/usr/share/icons/hicolor/256x256/apps

# A. Copy the entire OneDir folder to /opt
cp -r dist/PharmacyTracker/* deb-root/opt/$APP_NAME/

# B. Create a launcher script in /usr/bin
# This ensures the app starts with the correct working directory
cat > deb-root/usr/bin/$APP_NAME << EOL
#!/bin/bash
/opt/$APP_NAME/PharmacyTracker "\$@"
EOL
chmod +x deb-root/usr/bin/$APP_NAME

# C. Copy the icon
if [ -f "icon.png" ]; then
    cp icon.png deb-root/usr/share/icons/hicolor/256x256/apps/$APP_NAME.png
else
    echo "WARNING: icon.png not found. Desktop entry may have no icon."
fi

# D. Create Desktop Shortcut (Rebranded to LyttisRx)
cat > deb-root/usr/share/applications/$APP_NAME.desktop << EOL
[Desktop Entry]
Name=LyttisRx
Comment=LyttisRx Pharmacy Inventory & Sales Management
Exec=/usr/bin/$APP_NAME
Icon=$APP_NAME
Terminal=false
Type=Application
Categories=Utility;Medical;
StartupNotify=true
EOL

# E. Create Post-Install Script to refresh system caches
# This ensures the app appears in the "All Apps" list immediately after install
cat > postinst << EOL
#!/bin/bash
# Refresh desktop database
update-desktop-database -q
# Refresh icon cache
gtk-update-icon-cache -f -t /usr/share/icons/hicolor || true
EOL
chmod +x postinst

echo "--- 4. Building .deb Package ---"
# Note: We include the 'after-install' flag to trigger the cache refresh
fpm -s dir -t deb -n $APP_NAME -v $VERSION -C deb-root \
  --description "LyttisRx Pharmacy Management - Fast Boot Edition" \
  --maintainer "Michael Leli" \
  --license "MIT" \
  --after-install postinst \
  opt usr

# Move final package to dist/linux/
mv ${APP_NAME}_${VERSION}_*.deb dist/linux/

# Cleanup
rm -rf deb-root
rm postinst

echo "--- Done! ---"
echo "Package created in dist/linux/"
ls -lh dist/linux/*.deb