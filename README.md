# NBFC Fan Modes

A GNOME Shell extension that adds a **Fans** tile to Quick Settings for switching laptop fan modes,
plus an optional hotkey that cycles modes with GNOME's on-screen popup.

It uses [NBFC-Linux](https://github.com/nbfc-linux/nbfc-linux), so it works on the 300+ laptops NBFC has
profiles for.

| Mode | What happens |
|---|---|
| **Firmware** | NBFC is stopped and the laptop's own firmware controls the fans (the normal state) |
| **Auto** | NBFC runs its temperature curve for your model (can be hidden in preferences) |
| **Boost** | Fixed speed, 60 % by default (adjustable 10–95 %) |
| **Max** | Fans at 100 % |

- Click the tile to switch between Firmware and Boost. Use the arrow to pick any mode.
- A small fan icon appears in the top bar while NBFC controls the fans.
- No password prompt for the person at the laptop (see [Security](#security)).

Requires **GNOME 50**.

## Install

### 1. NBFC-Linux

Install NBFC-Linux for your distribution from its
[releases page](https://github.com/nbfc-linux/nbfc-linux/releases), then select your laptop's profile:

```sh
sudo nbfc config --recommend          # lists profiles matching your model
sudo nbfc config --set "<model>"
```

NBFC needs write access to the embedded controller. On Ubuntu that means the `ec_sys` module with
write support:

```sh
echo "options ec_sys write_support=1" | sudo tee /etc/modprobe.d/nbfc-ec_sys.conf
echo "ec_sys" | sudo tee /etc/modules-load.d/nbfc-ec_sys.conf
sudo modprobe -r ec_sys; sudo modprobe ec_sys
```

Check that your profile works before relying on it: `sudo nbfc start`, `nbfc status`, then `sudo nbfc stop`.

### 2. The helper (once, needs sudo)

```sh
git clone https://github.com/pralov-malla/nbfc-fan-modes.git
cd nbfc-fan-modes
sudo ./install.sh                     # add --acer-nitro-key on Acer Nitro laptops (see below)
```

This installs `/usr/local/libexec/nbfc-fan-modes-helper` and a polkit policy. That's all it changes.

### 3. The extension

From the **Extensions** app / [extensions.gnome.org](https://extensions.gnome.org) once published, or from
this folder:

```sh
make install
```

Log out and back in (needed on Wayland), then enable **NBFC Fan Modes** in the Extensions app.

## Hotkey

Set any accelerator in the extension's preferences, for example `<Super>F12`. Each press cycles through
the modes.

### Acer Nitro NitroSense key

The NitroSense key sends a key GNOME can't bind. `sudo ./install.sh --acer-nitro-key` remaps it to
`XF86Launch1`; enter `XF86Launch1` as the hotkey in preferences.
Tested on the **Acer Nitro AN515-54**. Other Nitro models may use a different scancode: run `sudo evtest`,
press the key and look for the `MSC_SCAN` value.

## Notes per laptop

**Acer Nitro AN515-54** (BIOS 1.29), tested:
- Once NBFC takes control, the firmware won't run the fans below about **4300 rpm** (0–50 % all give
  ≈4300 rpm, 60 % ≈4800 rpm, 80–100 % ≈6100 rpm). Firmware control idles at about **2000 rpm**.
- So on this model NBFC is useful for **more** cooling, not less. Turn off "Offer Auto mode" in
  preferences and use Firmware for everyday use, Boost or Max for gaming.
- Stopping NBFC (Firmware mode) reliably returns control to the firmware.

Reports for other models are welcome via issues.

## Security

Changing fan speed needs root. The extension never runs anything as root itself; it calls one small
helper through `pkexec`:

- The helper accepts only `firmware`, `auto` or `speed <0-100>`, and rejects everything else.
- The polkit policy allows it **without a password only for the user at the active local session**.
  Remote (SSH) and inactive sessions must authenticate as an administrator.
- Status is read with `nbfc status -j`, which needs no privileges.

Read [`helper/nbfc-fan-modes-helper`](helper/nbfc-fan-modes-helper) and the
[policy](helper/io.github.pralov-malla.nbfc-fan-modes.policy) before installing. Both are short.

## Uninstall

```sh
sudo ./uninstall.sh
gnome-extensions uninstall nbfc-fan-modes@pralov-malla.github.io
```

NBFC-Linux itself is left installed.

## License

GPL-2.0-or-later. See [LICENSE](LICENSE).
Not affiliated with Acer or the NBFC-Linux project. "Acer" and "Nitro" are trademarks of their owners,
used only to describe tested hardware.
