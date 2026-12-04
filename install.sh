#!/bin/sh
# Install the privileged part of NBFC Fan Modes (helper + polkit policy).
# Usage: sudo ./install.sh [--acer-nitro-key]
set -eu
cd "$(dirname "$0")"

ACER_KEY=0
for a in "$@"; do
    case "$a" in
        --acer-nitro-key) ACER_KEY=1 ;;
        -h|--help) echo "usage: sudo $0 [--acer-nitro-key]"; exit 0 ;;
        *) echo "unknown option: $a" >&2; exit 2 ;;
    esac
done

[ "$(id -u)" -eq 0 ] || { echo "Please run with sudo: sudo $0 $*" >&2; exit 1; }

if ! command -v nbfc >/dev/null 2>&1; then
    echo "nbfc-linux is not installed." >&2
    echo "Install it first: https://github.com/nbfc-linux/nbfc-linux#installation" >&2
    exit 1
fi

install -D -o root -g root -m 0755 helper/nbfc-fan-modes-helper \
    /usr/local/libexec/nbfc-fan-modes-helper
install -D -o root -g root -m 0644 helper/io.github.pralov-malla.nbfc-fan-modes.policy \
    /usr/share/polkit-1/actions/io.github.pralov-malla.nbfc-fan-modes.policy
echo "Installed helper and polkit policy."

if [ "$ACER_KEY" -eq 1 ]; then
    install -D -o root -g root -m 0644 hwdb/61-nbfc-fan-modes-acer-nitro.hwdb \
        /etc/udev/hwdb.d/61-nbfc-fan-modes-acer-nitro.hwdb
    systemd-hwdb update
    udevadm trigger --subsystem-match=input --action=change
    echo "Mapped the Acer NitroSense key to XF86Launch1."
fi

if ! nbfc status -s >/dev/null 2>&1 && ! [ -s /etc/nbfc/nbfc.json ]; then
    echo
    echo "NBFC is not configured yet. Pick your laptop's profile:"
    echo "  sudo nbfc config --recommend"
    echo "  sudo nbfc config --set \"<model>\""
fi

cat <<'MSG'

Next:
  1. Install the GNOME extension "NBFC Fan Modes" (Extensions app / extensions.gnome.org,
     or `make install` from this folder), then log out and back in.
  2. Optional: set a hotkey in the extension's preferences (XF86Launch1 for the Acer key).
MSG
