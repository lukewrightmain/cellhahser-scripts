#!/data/data/com.termux/files/usr/bin/bash
exec > >(tee /sdcard/Download/ch_randomx.log) 2>&1
set -e
# Keep existing settings files instead of stopping to ask about them
export APT_CONFIG="$HOME/.cellhasher-apt.conf"
echo 'Dpkg::Options { "--force-confdef"; "--force-confold"; };' > "$APT_CONFIG"

echo "[*] Configuring Termux for external app access..."
mkdir -p ~/.termux
if ! grep -q "allow-external-apps" ~/.termux/termux.properties 2>/dev/null; then
    echo "allow-external-apps = true" >> ~/.termux/termux.properties
    echo "[OK] allow-external-apps enabled"
else
    echo "[OK] allow-external-apps already configured"
fi

echo "[*] Updating Termux packages..."
pkg update -y
pkg upgrade -y

echo "[*] Installing dependencies..."
pkg install -y git ca-certificates

if ! command -v git >/dev/null 2>&1; then
    echo "[ERROR] git is still not available after pkg install."
    echo "[ERROR] In Termux, run: termux-change-repo and choose a working main repository mirror."
    exit 1
fi

echo "[*] Preparing CellMiner repository..."
if [ -d "$HOME/xmr-cellminer/.git" ]; then
    echo "[*] Repository exists, pulling latest changes..."
    cd "$HOME/xmr-cellminer"
    git pull --ff-only || git pull
else
    rm -rf "$HOME/xmr-cellminer"
    git clone https://github.com/CellHasher/XMR-Cellminer "$HOME/xmr-cellminer"
fi

echo "[*] Running auto-detect installer..."
cd "$HOME/xmr-cellminer"
bash install.sh

echo "[*] Verifying installation..."
if [ -f "$HOME/cellminer/cellminer" ]; then
    echo "[OK] CellMiner binary installed"
    ls -la "$HOME/cellminer/cellminer"
else
    echo "[ERROR] CellMiner binary not found after install!"
    exit 1
fi

echo "[OK] CellMiner installation complete!"
echo CH_FINISHED
