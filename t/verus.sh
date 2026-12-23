#!/data/data/com.termux/files/usr/bin/bash
exec > >(tee /sdcard/Download/ch_verus.log) 2>&1
# Keep existing settings files instead of stopping to ask about them
export APT_CONFIG="$HOME/.cellhasher-apt.conf"
echo 'Dpkg::Options { "--force-confdef"; "--force-confold"; };' > "$APT_CONFIG"
export DEBIAN_FRONTEND=noninteractive
export TERMUX_PKG_NO_PROMPT=1

echo "[*] Configuring Termux for external app access..."
mkdir -p ~/.termux
if ! grep -q "^allow-external-apps" ~/.termux/termux.properties 2>/dev/null; then
    sed -i 's/^# *allow-external-apps.*/allow-external-apps = true/' ~/.termux/termux.properties 2>/dev/null
    if ! grep -q "^allow-external-apps" ~/.termux/termux.properties 2>/dev/null; then
        echo "allow-external-apps = true" >> ~/.termux/termux.properties
    fi
    echo "[OK] allow-external-apps enabled"
else
    echo "[OK] allow-external-apps already configured"
fi

echo "[*] Setting up storage access..."
termux-setup-storage < /dev/null || true
sleep 2

echo "[*] Updating Termux..."
pkg --check-mirror update
pkg update -y
pkg upgrade -y

echo "[*] Installing deps..."
pkg install -y wget curl libjansson ca-certificates

if ! command -v wget >/dev/null 2>&1; then
    echo "[ERROR] wget is still not available after pkg install."
    echo "[ERROR] In Termux, run: termux-change-repo and choose a working main repository mirror."
    exit 1
fi

echo "[*] Detecting CPU -> branch..."
declare -A MAP=(["0x810"]="810" ["0x920"]="920" ["0x922"]="922" ["0x926"]="926" ["0x940"]="940" ["0x946"]="946" ["0x966"]="966" ["0xa20"]="1020" ["0xa22"]="1022" ["0xa26"]="1026" ["0xb02"]="11mp" ["0xb36"]="1136" ["0xb56"]="1156" ["0xb76"]="1176" ["0xc05"]="a5" ["0xc07"]="a7" ["0xc08"]="a8" ["0xc09"]="a9" ["0xc0d"]="a17" ["0xc0f"]="a15" ["0xc0e"]="a17" ["0xd01"]="a32" ["0xd02"]="a34" ["0xd03"]="a53" ["0xd04"]="a35" ["0xd05"]="a55" ["0xd06"]="a65" ["0xd07"]="a57" ["0xd08"]="a72" ["0xd09"]="a73" ["0xd0a"]="a75" ["0xd0b"]="a76" ["0xd0d"]="a77" ["0xd0e"]="a76ae" ["0xd41"]="a78" ["0xd42"]="a78ae" ["0xd43"]="a65ae" ["0xd44"]="x1" ["0xd46"]="a510" ["0xd47"]="a710" ["0xd48"]="x2" ["0xd4b"]="a78c" ["0xd4c"]="x1c" ["0xd4d"]="a715" ["0xd4e"]="x3" ["0xd80"]="a520" ["0xd81"]="a720" ["0xd82"]="x4" ["0xd85"]="x925" ["0xd87"]="a725" ["0xd0c"]="n1" ["0xd40"]="v1" ["0xd49"]="n2" ["0xd4a"]="e1" ["0xd4f"]="v2" ["0xd84"]="v3" ["0xd8e"]="n3" ["0xf"]="scorpion" ["0x2d"]="scorpion" ["0x4d"]="krait" ["0x6f"]="krait" ["0x201"]="kryo" ["0x205"]="kryo" ["0x211"]="kryo" ["0x800"]="kryo-falkor" ["0x801"]="a53" ["0x802"]="kryo-3xx-gold" ["0x803"]="kryo-3xx-silver" ["0x804"]="kryo-4xx-gold" ["0x805"]="kryo-4xx-silver" ["0xc00"]="falkor" ["0xc01"]="saphira" ["0xd01"]="taishan-v110" ["0xd02"]="taishan-v120" ["0xd40"]="a76" ["0xd41"]="a77" ["0x0"]="swift" ["0x1"]="cyclone" ["0x2"]="typhoon" ["0x3"]="typhoon-capri" ["0x4"]="twister" ["0x5"]="twister-elba-malta" ["0x6"]="hurricane" ["0x7"]="hurricane-myst" ["0x8"]="monsoon" ["0x9"]="mistral" ["0xb"]="vortex" ["0xc"]="tempest" ["0xf"]="tempest-m9" ["0x10"]="vortex-aruba" ["0x11"]="tempest-aruba" ["0x12"]="lightning" ["0x13"]="thunder" ["0x20"]="icestorm-a14" ["0x21"]="firestorm-a14" ["0x22"]="icestorm-m1" ["0x23"]="firestorm-m1" ["0x24"]="icestorm-m1-pro" ["0x25"]="firestorm-m1-pro" ["0x26"]="thunder-m10" ["0x28"]="icestorm-m1-max" ["0x29"]="firestorm-m1-max" ["0x30"]="blizzard-a15" ["0x31"]="avalanche-a15" ["0x32"]="blizzard-m2" ["0x33"]="avalanche-m2" ["0x34"]="blizzard-m2-pro" ["0x35"]="avalanche-m2-pro" ["0x36"]="sawtooth-a16" ["0x37"]="everest-a16" ["0x38"]="blizzard-m2-max" ["0x39"]="avalanche-m2-max")

# Hardcoded known branches from CellHasher/pre-compiled
KNOWN_BRANCHES="a34 a35 a53 a55 a57 a65 a65ae a72 a73 a75 a76 a76ae a77 a78 a78c a57-a53 a72-a53 a73-a53 a75-a55 a76-a55 a77-a55 a78-a55 em3-a55 em4-a75-a55 em5-a76-a55 x1-a78-a55 generic"

branch_exists() {
  for b in $KNOWN_BRANCHES; do
    [ "$b" = "$1" ] && return 0
  done
  return 1
}

# collect unique CPU parts
parts=$(grep -E "CPU part" /proc/cpuinfo | awk -F':' '{gsub(/ /, "", $2); print tolower($2)}' | sort -u)
detected_names=()

echo "[*] Found CPU parts: $parts"

for p in $parts; do
  name=${MAP["$p"]}
  if [ -n "$name" ]; then
    detected_names+=("$name")
    echo "[*] Part $p -> $name"
  else
    echo "[*] Part $p -> unknown"
  fi
done

branch="generic"

echo "[*] Detected CPU names: ${detected_names[@]}"

# Check if we have multiple CPU parts (potential combo)
if [ "${#detected_names[@]}" -gt 1 ]; then
  echo "[*] Multiple CPU parts detected, checking for combo branches..."
  
  for ((i=0; i<${#detected_names[@]}; i++)); do
    for ((j=i+1; j<${#detected_names[@]}; j++)); do
      name1="${detected_names[$i]}"
      name2="${detected_names[$j]}"
      
      combo1="${name1}-${name2}"
      combo2="${name2}-${name1}"
      
      echo "[*] Checking combo: $combo1"
      if branch_exists "$combo1"; then
        branch="$combo1"
        echo "[*] Found combo branch: $combo1"
        break 2
      fi
      
      echo "[*] Checking combo: $combo2"
      if branch_exists "$combo2"; then
        branch="$combo2"
        echo "[*] Found combo branch: $combo2"
        break 2
      fi
    done
  done
  
  # Try 3-part combos if still generic and we have 3+ parts
  if [ "$branch" = "generic" ] && [ "${#detected_names[@]}" -ge 3 ]; then
    echo "[*] Trying 3-part combo branches..."
    for ((i=0; i<${#detected_names[@]}; i++)); do
      for ((j=i+1; j<${#detected_names[@]}; j++)); do
        for ((k=j+1; k<${#detected_names[@]}; k++)); do
          n1="${detected_names[$i]}"
          n2="${detected_names[$j]}"
          n3="${detected_names[$k]}"
          for combo in "$n1-$n2-$n3" "$n1-$n3-$n2" "$n2-$n1-$n3" "$n2-$n3-$n1" "$n3-$n1-$n2" "$n3-$n2-$n1"; do
            echo "[*] Checking 3-part: $combo"
            if branch_exists "$combo"; then
              branch="$combo"
              echo "[*] Found 3-part combo branch: $combo"
              break 4
            fi
          done
        done
      done
    done
  fi
fi

# If still generic and we have detected names, try single branches
if [ "$branch" = "generic" ] && [ "${#detected_names[@]}" -gt 0 ]; then
  echo "[*] No combo branch found, trying single CPU branches..."
  
  for name in "${detected_names[@]}"; do
    echo "[*] Checking single branch: $name"
    if branch_exists "$name"; then
      branch="$name"
      echo "[*] Found single branch: $name"
      break
    fi
  done
fi

echo "[*] Final branch selection: $branch"

echo "[*] Preparing ~/ccminer..."
mkdir -p ~/ccminer
cd ~/ccminer

echo "[*] Downloading ccminer from branch: $branch..."
wget -q "https://raw.githubusercontent.com/cellhasher/pre-compiled/$branch/ccminer" -O ccminer && chmod +x ccminer || { echo "[ERROR] Failed to download ccminer"; exit 1; }

echo "[*] Downloading start.sh from branch: $branch..."
wget -q "https://raw.githubusercontent.com/cellhasher/pre-compiled/$branch/start.sh" -O start.sh && chmod +x start.sh || echo "[*] No start.sh on this branch (OK)"

echo "[OK] Verus install complete with branch: $branch"
echo CH_FINISHED
