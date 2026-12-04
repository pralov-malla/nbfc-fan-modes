#!/bin/sh
# Remove the privileged part of NBFC Fan Modes. Leaves nbfc-linux itself alone.
# Usage: sudo ./uninstall.sh
set -eu
[ "$(id -u)" -eq 0 ] || { echo "Please run with sudo: sudo $0" >&2; exit 1; }
rm -f /usr/local/libexec/nbfc-fan-modes-helper \
      /usr/share/polkit-1/actions/io.github.pralov-malla.nbfc-fan-modes.policy
if [ -e /etc/udev/hwdb.d/61-nbfc-fan-modes-acer-nitro.hwdb ]; then
    rm -f /etc/udev/hwdb.d/61-nbfc-fan-modes-acer-nitro.hwdb
    systemd-hwdb update
    udevadm trigger --subsystem-match=input --action=change
fi
echo "Removed helper, polkit policy and key mapping."
echo "To remove the extension: gnome-extensions uninstall nbfc-fan-modes@pralov-malla.github.io"
