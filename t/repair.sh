#!/data/data/com.termux/files/usr/bin/bash
exec > >(tee /sdcard/Download/ch_repair.log) 2>&1
# Keep existing settings files instead of stopping to ask about them
export APT_CONFIG="$HOME/.cellhasher-apt.conf"
echo 'Dpkg::Options { "--force-confdef"; "--force-confold"; };' > "$APT_CONFIG"
echo "[+] Repairing Termux APT state..."
rm -rf $PREFIX/var/lib/apt/lists/*
rm -rf $PREFIX/var/cache/apt/archives/*
pkg clean
pkg update -y
pkg upgrade -y
echo "[+] Done. You can re-run your miner installer now."
echo CH_FINISHED
