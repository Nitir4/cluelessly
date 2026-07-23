#!/bin/bash
# Installer script to register F AI Interviews as a native Linux Desktop Application

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
EXEC_PATH="$APP_DIR/out/F AI Interviews-linux-x64/F AI Interviews"
ICON_PATH="$APP_DIR/src/assets/logo.png"
DESKTOP_FILE="$HOME/.local/share/applications/f_aiinterviews.desktop"

mkdir -p "$HOME/.local/share/applications"

# Remove any legacy desktop entries
rm -f "$HOME/.local/share/applications/f-internship.desktop"
rm -f "$HOME/.local/share/applications/f_internship.desktop"
rm -f "$HOME/.local/share/applications/finternship.desktop"

cat << EOF > "$DESKTOP_FILE"
[Desktop Entry]
Name=F AI Interviews
GenericName=AI Interview Assistant
Comment=Desktop AI assistant for interviews and real-time guidance
Exec="$EXEC_PATH" %U
Icon=$ICON_PATH
Terminal=false
Type=Application
Categories=Development;Utility;Education;
StartupWMClass=f_aiinterviews
EOF

chmod +x "$DESKTOP_FILE"
if [ -f "$EXEC_PATH" ]; then
    chmod +x "$EXEC_PATH"
fi

if command -v update-desktop-database &> /dev/null; then
    update-desktop-database "$HOME/.local/share/applications" 2>/dev/null || true
fi

echo "✅ F AI Interviews desktop application shortcut successfully installed to $DESKTOP_FILE"
echo "🗑️ Removed legacy 'F Internship' launcher entries."
echo "🚀 You can now launch 'F AI Interviews' directly from your application launcher/menu!"
