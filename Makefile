UUID := nbfc-fan-modes@pralov-malla.github.io
ZIP  := $(UUID).shell-extension.zip

.PHONY: zip install uninstall clean

# Zip for extensions.gnome.org (schemas are compiled by GNOME on install)
zip:
	gnome-extensions pack extension --force --out-dir . \
		--extra-source=icons --schema=schemas/org.gnome.shell.extensions.nbfc-fan-modes.gschema.xml

# Install the extension for the current user (log out and back in afterwards)
install: zip
	gnome-extensions install --force $(ZIP)
	@echo "Installed. Log out and back in, then: gnome-extensions enable $(UUID)"

uninstall:
	gnome-extensions uninstall $(UUID)

clean:
	rm -f $(ZIP)
