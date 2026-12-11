# Dead Zone · Salvage Index

An offline item reference for The Last Stand: Dead Zone. Version 1.4.0 contains 2,269 cards, including 142 named books and tactics manuals. Look up scavenging locations, documented mission levels, recycling sources and crafting recipes. The catalog includes all 225 entries in the component directory.

## Download and extract

1. [Download Dead-Zone-Salvage-Index-1.4.0.zip](https://github.com/pixelgraple/dead-zone-salvage-index/releases/download/v1.4.0/Dead-Zone-Salvage-Index-1.4.0.zip). This ZIP works with the desktop versions of Brave, Google Chrome, and Microsoft Edge.
2. Extract it to a folder you plan to keep, such as **Documents → Dead Zone Salvage Index**. On Windows, right-click the ZIP and choose **Extract All**. On macOS, double-click the ZIP in Finder.
3. Open the extracted folder. The folder you’ll select in your browser contains `manifest.json`, `finder.html`, and `assets` together. Keep it in place after installation.

## Install in Brave

1. Type `brave://extensions` in the address bar and press **Enter**.
2. Turn on **Developer mode**, click **Load unpacked**, and select the extracted folder containing `manifest.json`.
3. Open the toolbar’s **Extensions** puzzle-piece menu and click the pin beside **Dead Zone · Salvage Index**.

## Install in Google Chrome

1. Type `chrome://extensions` in the address bar and press **Enter**.
2. Turn on **Developer mode** in the upper-right corner. Click **Load unpacked** and select the extracted folder containing `manifest.json`.
3. Open the **Extensions** puzzle-piece menu on the toolbar. Click the pin beside **Dead Zone · Salvage Index** to keep its icon visible.

## Install in Microsoft Edge

1. Type `edge://extensions` in the address bar and press **Enter**.
2. Turn on **Developer mode**. Click **Load unpacked** and select the extracted folder containing `manifest.json`.
3. Open **Extensions** on the toolbar. Beside **Dead Zone · Salvage Index**, choose **Show in toolbar**. If the Extensions button is hidden, open the **…** menu and choose **Extensions**.

## Check the installation

Click the Salvage Index toolbar icon and search **EXO Battery Unit**. Under **Where to find it**, you should see **EXO Parts Cache - Basic**. Switch to **Used for** to see **EXO Base Power** among its recipes. You can do this with the game closed.

## Update an existing installation

1. Use the same browser profile where you installed Salvage Index. Open its extensions page using the address above for your browser.
2. Extract the updated ZIP. Copy its contents into the original extension folder and choose **Replace** when prompted. The new `manifest.json` belongs directly inside that folder.
3. On the extensions page, click **Reload** on the Salvage Index card, then reopen its toolbar popup. The extension card shows the version you installed. Updating in the same folder and profile preserves your saved items and recent lookups.

### Hourly update checks in the 1.4.1 preview

[Download the 1.4.1 preview ZIP](https://github.com/pixelgraple/dead-zone-salvage-index/releases/download/v1.4.1/Dead-Zone-Salvage-Index-1.4.1.zip). Follow the same install or update steps above. Version 1.4.0 is the stable book-search release. Install the preview once to get the updater.

- Open **Updates → Check now** in the popup for an immediate check. The extension also checks GitHub’s Latest stable release about once an hour while the browser runs. A **NEW** toolbar badge appears when a newer stable version is available. A sleeping computer checks again after waking.
- Keep **Developer mode** on. Choose **Download ZIP**, extract the files into the original extension folder, then select **Updates → Install a downloaded update → Reload installed files**. You can also use **Reload** on the browser’s extensions page.
- For an unpacked installation, the browser loads extension code from the folder you selected. Replacing those files is a manual step. Browser-managed updates can activate automatically when a supported distribution channel supplies them. [Chrome extension distribution](https://developer.chrome.com/docs/extensions/how-to/distribute/host-on-linux)
- Item searches work offline. Update checks request only public release metadata from GitHub. Search terms, bookmarks and recent items stay on your device.

## Troubleshooting

- **The browser says the manifest is missing.** Open the extracted folder in your file manager. If there’s another folder inside it, go one level deeper until you see `manifest.json`. Choose that folder with **Load unpacked**.
- **The toolbar icon is missing.** Open **Extensions**. In Brave or Chrome, pin **Dead Zone · Salvage Index**. In Edge, choose **Show in toolbar** beside the extension.
- **An older version still appears.** Check the version in the original folder’s `manifest.json`, then use **Reload** on the extension card in the same browser profile.
- **The icon disappears after reload.** Reopen the browser’s extensions page, turn on **Developer mode**, and check that Salvage Index is enabled. Chrome and Brave can disable unpacked extensions on reload when Developer mode is off.

## Using the index

Type an item name to see recycling sources and likely scavenging locations. Exact names open immediately. Arrow keys and Enter select a suggestion. Escape clears a search, and `/` focuses the search field. Brave can open the popup with **Alt+Shift+J** when that shortcut is available.

In version 1.4.0, search **book** to browse 142 titles and tactics manuals. Each result gives an acquisition hint. Try **challenge books**, **tactics manuals**, or **book anatomy**. Open a title for its sources and use the back link to return to your place. Map examples identify matching containers in original layouts. A mission level appears when the item article documents its scavenging threshold. Some historical and revival-only items have unverified sources.

Search **EXO Battery Unit** for its cache and crafting uses, or **Tactics Page - Defensive** for its book and manual connections.

Choose **Used for** to see documented crafting, compound, and research uses. Cylinder lists the recipe quantities, weapon levels, and bench requirements for Four Shot and Bulldog. Each links to the corresponding wiki recipe.

Search **Christmas chests**, **Thanksgiving**, or **Halloween keys** to browse a holiday collection. Box cards distinguish compatible keys, possible rewards, and documented guaranteed contents. Historical sources describe the original event edition.

Bookmark items to keep them in **Saved**. **Recent** holds the last ten lookups. **Copy list** includes acquisition sources, documented uses, and item conditions. The top-right button opens a reference window beside the game.

The catalog works offline. Source links open the wiki or Revive item directory when selected. Saved items and recent lookups live in the extension’s local storage. The local preview uses its own storage. See `credits.html` for data and font attribution.

For a local preview, open `finder.html` in your browser.
