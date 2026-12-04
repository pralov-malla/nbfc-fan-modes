// NBFC Fan Modes — preferences window.
// SPDX-License-Identifier: GPL-2.0-or-later

import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk';

import {ExtensionPreferences} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

export default class NbfcFanModesPrefs extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const settings = this.getSettings();
        const page = new Adw.PreferencesPage({icon_name: 'preferences-system-symbolic'});
        window.add(page);

        // Modes
        const modes = new Adw.PreferencesGroup({
            title: 'Modes',
            description: 'Firmware mode stops NBFC and lets the laptop control the fans.',
        });
        page.add(modes);

        const autoRow = new Adw.SwitchRow({
            title: 'Offer “Auto” mode',
            subtitle: 'NBFC’s temperature curve. Turn off if it is louder than the firmware on your laptop.',
        });
        settings.bind('show-auto', autoRow, 'active', Gio.SettingsBindFlags.DEFAULT);
        modes.add(autoRow);

        const boostRow = new Adw.SpinRow({
            title: 'Boost speed',
            subtitle: 'Fan speed in percent for Boost mode',
            adjustment: new Gtk.Adjustment({lower: 10, upper: 95, step_increment: 5, page_increment: 10}),
        });
        settings.bind('boost-speed', boostRow, 'value', Gio.SettingsBindFlags.DEFAULT);
        modes.add(boostRow);

        // Hotkey
        const keys = new Adw.PreferencesGroup({
            title: 'Hotkey',
            description: 'Each press cycles through the modes and shows an on-screen popup.',
        });
        page.add(keys);

        const keyRow = new Adw.EntryRow({
            title: 'Accelerator (e.g. XF86Launch1 or <Super>F12; empty = none)',
            show_apply_button: true,
        });
        keyRow.text = settings.get_strv('cycle-key')[0] ?? '';
        keyRow.connect('apply', () => {
            const accel = keyRow.text.trim();
            if (accel === '') {
                settings.set_strv('cycle-key', []);
                keyRow.remove_css_class('error');
                return;
            }
            const [ok] = Gtk.accelerator_parse(accel);
            if (ok) {
                settings.set_strv('cycle-key', [accel]);
                keyRow.remove_css_class('error');
            } else {
                keyRow.add_css_class('error');
            }
        });
        keys.add(keyRow);

        keys.add(new Adw.ActionRow({
            title: 'Acer Nitro key',
            subtitle: 'Run “sudo ./install.sh --acer-nitro-key”, then use XF86Launch1.',
        }));
    }
}
