#!/bin/bash
# Installer script to register Cluelessly as a native Linux Desktop Application

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
EXEC_PATH="$APP_DIR/out/Cluelessly-linux-x64/Cluelessly"
ICON_PATH="$APP_DIR/src/assets/logo.png"
DESKTOP_FILE="$HOME/.local/share/applications/cluelessly.desktop"

mkdir -p "$HOME/.local/share/applications"

# Remove any legacy desktop entries
rm -f "$HOME/.local/share/applications/f-internship.desktop"
rm -f "$HOME/.local/share/applications/f_internship.desktop"
rm -f "$HOME/.local/share/applications/finternship.desktop"
rm -f "$HOME/.local/share/applications/f_aiinterviews.desktop"

cat << EOF > "$DESKTOP_FILE"
[Desktop Entry]
Name=Cluelessly
GenericName=AI Interview Assistant
Comment=Desktop AI assistant for interviews and real-time guidance
Exec="$EXEC_PATH" %U
Icon=$ICON_PATH
Terminal=false
Type=Application
Categories=Development;Utility;Education;
StartupWMClass=cluelessly
EOF

chmod +x "$DESKTOP_FILE"
if [ -d "$HOME/Desktop" ]; then
    cp "$DESKTOP_FILE" "$HOME/Desktop/cluelessly.desktop"
    chmod +x "$HOME/Desktop/cluelessly.desktop"
    (gio trust "$HOME/Desktop/cluelessly.desktop" 2>/dev/null || true)
fi

if [ -f "$EXEC_PATH" ]; then
    chmod +x "$EXEC_PATH"
fi

if command -v update-desktop-database &> /dev/null; then
    update-desktop-database "$HOME/.local/share/applications" 2>/dev/null || true
fi

echo "✅ Cluelessly desktop application shortcut successfully installed to $DESKTOP_FILE and ~/Desktop"
echo "🗑️ Removed legacy launcher entries."
echo "🚀 You can now launch 'Cluelessly' directly from your desktop or application menu!"

