#!/data/data/com.termux/files/usr/bin/bash
set -e

echo "=============================================="
echo "   PaperMC Minecraft Server Installer"
echo "   Dynamic Latest Version | Java 25"
echo "=============================================="
echo ""

# Step 1: Update system
echo "[1/7] Updating Termux packages..."
yes '' | pkg upgrade -y 2>/dev/null || true
pkg update -y 2>/dev/null || true
echo "[OK] System updated!"
echo ""

# Step 2: Install dependencies
echo "[2/7] Installing dependencies (openjdk-25, curl, jq)..."
pkg install -y openjdk-25 curl jq 2>/dev/null || {
    echo "[!] First attempt failed, retrying..."
    pkg install -y openjdk-25 curl jq
}
echo "[OK] Dependencies installed!"
echo ""

# Enforce Java 25 usage (required for MC 26.1+)
export JAVA_HOME=$PREFIX/lib/jvm/java-25-openjdk
export PATH=$JAVA_HOME/bin:$PATH

echo "[OK] Java enforced:"
java -version
echo ""

# Step 3: Create server directory
echo "[3/7] Creating Minecraft server directory..."
mkdir -p ~/mc
cd ~/mc
echo "[OK] Server directory ready: ~/mc"
echo ""

# Step 4: Download latest PaperMC server
echo "[4/7] Fetching latest PaperMC version..."

PAPER_API="https://fill.papermc.io/v3/projects/paper"
PAPER_AGENT="Cellhasher-Minecraft-Deployer/2.0 (https://github.com/CellHasher/Beta-Cellhasher)"

# Newest version that has a stable build
PAPER_URL=""
for LATEST_VERSION in $(curl -fsSL -A "$PAPER_AGENT" "$PAPER_API" | jq -r '.versions[][]'); do
    PAPER_URL=$(curl -fsSL -A "$PAPER_AGENT" "$PAPER_API/versions/$LATEST_VERSION/builds" | jq -r 'first(.[] | select(.channel == "STABLE") | .downloads."server:default".url) // empty')
    [ -n "$PAPER_URL" ] && break
done

if [ -z "$PAPER_URL" ]; then
    echo "[ERROR] Could not find a PaperMC download. Check the phone's internet connection."
    exit 1
fi

echo "[*] Latest Paper version: $LATEST_VERSION"

rm -f paper.jar
curl -fL -A "$PAPER_AGENT" -o paper.jar "$PAPER_URL" --progress-bar || rm -f paper.jar

if [ ! -f paper.jar ]; then
    echo "[ERROR] Failed to download PaperMC!"
    exit 1
fi

FILE_SIZE=$(du -h paper.jar | cut -f1)
echo "[OK] PaperMC downloaded successfully ($FILE_SIZE)"
echo ""

# Step 5: Initial server run (generates EULA)
echo "[5/7] Running initial server startup to generate EULA..."
echo "[*] This will fail with EULA error - that's expected!"
java -Xms512M -Xmx1024M -jar paper.jar nogui 2>&1 || true
echo "[OK] Initial run complete!"
echo ""

# Step 6: Accept EULA automatically
echo "[6/7] Accepting Minecraft EULA..."
if [ -f "eula.txt" ]; then
    sed -i 's/eula=false/eula=true/g' eula.txt
    echo "[OK] EULA accepted!"
else
    echo "eula=true" > eula.txt
    echo "[OK] EULA file created and accepted!"
fi
echo ""

# Step 7: Configure server.properties for mobile
echo "[7/7] Configuring server for mobile optimization..."
if [ -f "server.properties" ]; then
    # Optimize for mobile devices
    sed -i 's/view-distance=10/view-distance=6/g' server.properties 2>/dev/null || true
    sed -i 's/simulation-distance=10/simulation-distance=4/g' server.properties 2>/dev/null || true
    sed -i 's/max-players=20/max-players=5/g' server.properties 2>/dev/null || true
    echo "[OK] Server configured for mobile!"
else
    echo "[*] server.properties will be created on first run"
fi
echo ""

echo "=============================================="
echo "   Installation Complete!"
echo "=============================================="
echo ""
echo "To start your Minecraft server, run:"
echo "  cd ~/mc && java -Xms512M -Xmx1024M -jar paper.jar nogui"
echo ""
echo "Server will be available on port 25565"
echo "Connect using your device's IP address"
echo ""

# Final server start
echo "[*] Starting Minecraft server now..."
echo "=============================================="
java -Xms512M -Xmx1024M -jar paper.jar nogui
