// NBFC Fan Modes — GNOME Shell extension.
// SPDX-License-Identifier: GPL-2.0-or-later
//
// Fan changes run `pkexec /usr/local/libexec/nbfc-fan-modes-helper ...`
// (installed by install.sh from the project page). Status is read with
// `nbfc status -j`, which needs no privileges.

import GObject from 'gi://GObject';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Meta from 'gi://Meta';
import Shell from 'gi://Shell';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import {QuickMenuToggle, SystemIndicator} from 'resource:///org/gnome/shell/ui/quickSettings.js';

const HELPER = '/usr/local/libexec/nbfc-fan-modes-helper';
const PROJECT_URL = 'github.com/pralov-malla/nbfc-fan-modes';

function run(argv) {
    return new Promise((resolve, reject) => {
        try {
            const proc = Gio.Subprocess.new(argv,
                Gio.SubprocessFlags.STDOUT_PIPE | Gio.SubprocessFlags.STDERR_PIPE);
            proc.communicate_utf8_async(null, null, (p, res) => {
                try {
                    const [, out, err] = p.communicate_utf8_finish(res);
                    resolve({ok: p.get_successful(), out: out ?? '', err: err ?? ''});
                } catch (e) {
                    reject(e);
                }
            });
        } catch (e) {
            reject(e);
        }
    });
}

const FanToggle = GObject.registerClass(
class FanToggle extends QuickMenuToggle {
    _init(ext) {
        super._init({title: 'Fans', subtitle: '', gicon: ext.fanIcon, toggleMode: false});
        this._ext = ext;
        this.menu.setHeader(ext.fanIcon, 'Fan Mode', 'NBFC');

        this._modeSection = new PopupMenu.PopupMenuSection();
        this.menu.addMenuItem(this._modeSection);
        this.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());
        this._status = new PopupMenu.PopupMenuItem('', {reactive: false});
        this.menu.addMenuItem(this._status);
        this._items = {};

        // Clicking the tile: Firmware <-> Boost
        this.connect('clicked', () =>
            ext.setMode(ext.mode === 'firmware' ? 'boost' : 'firmware'));
        this.menu.connect('open-state-changed', (_m, open) => {
            if (open)
                ext.refresh();
        });
    }

    rebuild(modes) {
        this._modeSection.removeAll();
        this._items = {};
        for (const [id, m] of Object.entries(modes)) {
            const item = new PopupMenu.PopupImageMenuItem(`${m.label}  ·  ${m.detail}`, m.icon);
            item.connect('activate', () => this._ext.setMode(id));
            this._modeSection.addMenuItem(item);
            this._items[id] = item;
        }
    }

    update({mode, modes, speeds, busy, problem}) {
        this.checked = !problem && mode !== 'firmware';
        this.subtitle = problem ? 'Not available'
            : busy ? 'Switching…'
                : modes[mode]?.label ?? '';
        for (const [id, item] of Object.entries(this._items)) {
            item.setOrnament(id === mode ? PopupMenu.Ornament.CHECK : PopupMenu.Ornament.NO_DOT);
            item.sensitive = !problem;
        }
        this._status.label.text = problem
            ? problem
            : speeds ?? 'Fans controlled by the firmware';
    }
});

const FanIndicator = GObject.registerClass(
class FanIndicator extends SystemIndicator {
    _init(ext) {
        super._init();
        this._icon = this._addIndicator();
        this._icon.gicon = ext.fanIcon;
        this._icon.visible = false;
        this.toggle = new FanToggle(ext);
        this.quickSettingsItems.push(this.toggle);
    }

    update(state) {
        this._icon.visible = !state.problem && state.mode !== 'firmware';
        this.toggle.update(state);
    }
});

export default class NbfcFanModesExtension extends Extension {
    enable() {
        this.fanIcon = Gio.icon_new_for_string(`${this.path}/icons/nbfc-fan-symbolic.svg`);
        this.mode = 'firmware';
        this._speeds = null;
        this._busy = false;
        this._problem = null;
        this._destroyed = false;
        this._timeoutId = 0;

        this._settings = this.getSettings();
        this._settingsIds = ['changed::show-auto', 'changed::boost-speed'].map(sig =>
            this._settings.connect(sig, () => this._rebuild()));

        this._indicator = new FanIndicator(this);
        Main.panel.statusArea.quickSettings.addExternalIndicator(this._indicator);
        this._rebuild();

        Main.wm.addKeybinding('cycle-key', this._settings, Meta.KeyBindingFlags.NONE,
            Shell.ActionMode.NORMAL | Shell.ActionMode.OVERVIEW | Shell.ActionMode.POPUP,
            () => this.cycle());

        this.refresh();
    }

    disable() {
        this._destroyed = true;
        if (this._timeoutId) {
            GLib.source_remove(this._timeoutId);
            this._timeoutId = 0;
        }
        Main.wm.removeKeybinding('cycle-key');
        this._settingsIds?.forEach(id => this._settings.disconnect(id));
        this._settingsIds = null;
        this._indicator?.quickSettingsItems.forEach(i => i.destroy());
        this._indicator?.destroy();
        this._indicator = null;
        this._settings = null;
        this.fanIcon = null;
    }

    get modes() {
        const boost = this._settings.get_int('boost-speed');
        const modes = {
            firmware: {label: 'Firmware', detail: 'Laptop decides (NBFC off)', level: 0.15,
                icon: 'power-profile-power-saver-symbolic'},
        };
        if (this._settings.get_boolean('show-auto')) {
            modes.auto = {label: 'Auto', detail: 'NBFC temperature curve', level: 0.4,
                icon: 'power-profile-balanced-symbolic'};
        }
        modes.boost = {label: 'Boost', detail: `Fans at ${boost}%`, level: boost / 100,
            icon: 'power-profile-performance-symbolic', speed: boost};
        modes.max = {label: 'Max', detail: 'Fans at 100%', level: 1.0,
            icon: 'power-profile-performance-symbolic', speed: 100};
        return modes;
    }

    _rebuild() {
        this._indicator.toggle.rebuild(this.modes);
        this._render();
    }

    _render() {
        if (this._destroyed)
            return;
        this._indicator.update({
            mode: this.mode, modes: this.modes, speeds: this._speeds,
            busy: this._busy, problem: this._problem,
        });
    }

    async refresh() {
        try {
            if (!GLib.file_test(HELPER, GLib.FileTest.IS_EXECUTABLE))
                throw new Error(`Helper not installed, see ${PROJECT_URL}`);
            if (!GLib.find_program_in_path('nbfc'))
                throw new Error('nbfc-linux is not installed');
            this._problem = null;

            const active = (await run(['systemctl', 'is-active', 'nbfc_service'])).out.trim() === 'active';
            if (!active) {
                this.mode = 'firmware';
                this._speeds = null;
            } else {
                const fans = JSON.parse((await run(['nbfc', 'status', '-j'])).out).Fans ?? [];
                const f = fans[0];
                if (!f)
                    this.mode = 'firmware';
                else if (f.AutoMode)
                    this.mode = 'auto';
                else
                    this.mode = f.RequestedSpeed >= 99 ? 'max' : 'boost';
                this._speeds = fans.length
                    ? fans.map(x => `${x.Name.replace(/ fan$/i, '')} ${Math.round(x.CurrentSpeed)}%`).join('  ·  ')
                    : null;
            }
        } catch (e) {
            if (e instanceof SyntaxError) {
                // nbfc printed no JSON (service starting/stopping); keep last state
            } else {
                this._problem = e.message;
            }
        }
        this._render();
    }

    cycle() {
        const ids = Object.keys(this.modes);
        const i = ids.indexOf(this.mode);
        this.setMode(ids[(i + 1) % ids.length]);
    }

    async setMode(id) {
        const m = this.modes[id];
        if (this._problem) {
            Main.notify('NBFC Fan Modes', this._problem);
            return;
        }
        if (this._busy || !m)
            return;
        this._busy = true;
        this._render();
        Main.osdWindowManager.showAll(Gio.ThemedIcon.new(m.icon), `Fans: ${m.label}`, m.level, 1);

        const args = id === 'firmware' ? ['firmware']
            : id === 'auto' ? ['auto']
                : ['speed', String(m.speed)];
        let ok = false;
        let reason = '';
        try {
            const res = await run(['pkexec', HELPER, ...args]);
            ok = res.ok;
            reason = res.err.trim().split('\n').pop() ?? '';
        } catch (e) {
            reason = e.message;
        }
        if (!ok)
            console.error(`nbfc-fan-modes: ${HELPER} ${args.join(' ')} failed: ${reason}`);
        this._busy = false;
        if (this._destroyed)
            return;
        if (ok)
            this.mode = id;
        else
            Main.notify('Fan mode change failed',
                `Could not switch to ${m.label}.${reason ? `\n${reason}` : ''}`);
        this._render();

        if (this._timeoutId)
            GLib.source_remove(this._timeoutId);
        this._timeoutId = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, 2, () => {
            this._timeoutId = 0;
            this.refresh();
            return GLib.SOURCE_REMOVE;
        });
    }
}
