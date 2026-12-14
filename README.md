# Dead Zone · Salvage Index

[Download Salvage Index 1.15.0](https://github.com/pixelgraple/dead-zone-salvage-index/releases/download/v1.15.0/Dead-Zone-Salvage-Index-1.15.0.zip) · [Update an existing installation](#update-an-existing-installation) · [Open the web field guide](https://kluxai.org/deadzone/)

Search 2,269 entries for The Last Stand: Dead Zone, compare community loot reports and check past trades. The catalog and its illustrations are available offline.

## Chat with DZ Wiki in 1.15.0

Open **DZ Wiki** at the top of the extension or [chat in the field guide](https://kluxai.org/deadzone/?view=chat). Try “How do I craft two Heavy Fabric?” followed by “What about five?” You can also ask “What rolls have players found for Hammer at level 14?” and switch levels in the next message. Check the linked game records when comparing items.

**Enter** sends your message. **Shift + Enter** adds a line. Use the pop-out if you want to keep chat open while playing. The chat service uses the Discord bot’s game sources. It runs separately and never posts your messages to Discord. Only the question and recent exchanges are sent for chat. The 8,192-token window includes the answer budget and drops older exchanges as needed. Each browser profile keeps its own conversation and draft, separately for the extension and website. **Clear chat** deletes the current copy. It also expires when reopened after 24 hours of inactivity.

## Mission rolls

Open a weapon or gear card and scroll to **Mission rolls**. **Mine** uses complete reports saved in this browser, including earlier scans and local imports. **Community** shows the public sample separately. You can also pin a card under **My mission reports** and click **Compare level … rolls**.

1. Leave the completed mission report open until the loot scan finishes. Pickup notices alone only contain names and quantities.
2. Pick an **Item level**. Its number comes from the equipment card. The most sampled level appears first. Pick a **Variant** to isolate a displayed name and quality. All variants can include different modifiers.
3. Read **Min**, **Max** and **Seen** for each stat. A single reading appears once. Lower and upper damage each have their own observed range. Missing values are excluded. Two copies in two slots count separately. A report retry adds no new samples.

To contribute, turn on **Community → Report sharing → Share item levels**, then **Share item rolls**. Both settings start off. **Share map zones** is independent. Check for **Roll sharing on** and leave the Loot tab open until the scan finishes. Expand a report to see how many equipment cards the community index confirmed.

Turning sharing on only affects new complete scans. If an earlier contribution included item levels but missed the rolls, choose **Share this report’s rolls** on that one report. This fills a missing set once, keeping the mission count unchanged. Imported reports remain local. Version 1.15.0 also reads Good and Poor quality labels and Minimum Effective Range. The observed ranges describe the drops people shared. More drops can change both ends of a range.

## Revive stats

The December 13, 2026 snapshot of the [Revive item list](https://deadzonegame.net/items) includes 2,200 item IDs on 2,150 cards. Editions share a card where appropriate. The remaining 119 reference cards keep their existing historical information. Five component icons were missing at the source.

Open **Search filters** and select **Weapon** or **Armor & vests**. Sort by **Max damage**, **Min damage**, **Health**, a resistance or a scavenging bonus to put the highest published values first. Unlisted values follow. Search by name or try **scavenge speed**. The armor group matches gear with the original vest slot by ID.

**Revive stats** shows the listed damage per hit, level, quality and bonuses. Single bonuses and caps are labeled separately. The catalog does not estimate random rolls or the effect of leveling. Open the details below to see listed prices, recipes, recycling yields and supply boxes. Select a linked ingredient to view its card.

**Original game stats** and **Original book effects & editions** keep the earlier reference available. Try **Camouflage in the Apocalypse** for two durations or **Anatomy 101** to compare editions. **Copy list** includes the source date and documented editions. See [Sources and credits](credits.html).

![Salvage Index showing Revive stats](https://raw.githubusercontent.com/pixelgraple/dead-zone-salvage-index/v1.13.0/docs/revive.png)

The new toolbar and pop-out match the KluxAI field guide. Use the grid and list buttons to switch layouts. Open a card, then choose **Field guide** to see that item on the website with your current level filters. The next time you open Salvage Index it remembers the last item you selected.

The unpacked edition automatically records and shares loot on the game site. Map zones, item levels and numeric equipment rolls are optional. [Read the privacy policy](PRIVACY.md)

## Fair Trade

Open **Fair Trade** to search past Dead Zone Revive trades by item or exchange. **Past trades** on an item card opens that search for the selected item. Choose **Agreed or paid** to see exchanges supported by a public agreement or a participant’s payment report. **Original listing** shows the terms posted for a listing marked purchased. Each row links to its evidence in Discord and labels its date in UTC.

The bundled trade history works offline. To bring in a newer desktop catalog, choose **Export for Salvage Index** in the BetterDiscord trade plugin, then **Fair Trade → Update from BetterDiscord → Import trade catalog**. Imports merge by trade ID and stay in that browser.


## Search by level and compare reported places

Open **Search filters**, choose **Mission level** or **Item level**, type a lower or upper bound (or both), and select **Apply**. Use **Browse matches** with **Weapon**, **Gear**, or **Community finds** to narrow the list. Equal bounds search one level. Reference levels use Revive where available. When only a minimum is listed, the filter includes just that confirmed level. Each item card lists up to five reported building and zone pairs, ranked by the fraction of complete missions that found the item. Each row shows the sample size.

For item-level statistics, contributors can enable **Community → Share item levels**. Only future complete reports with conclusive item-level evidence count. Ordinary mission-level rates continue to include older complete reports.

## Record mission loot

Open **Community finds** on an item card or search the [public loot index](https://legends-rpg.com/deadzone-salvage/). Anyone can search with the game closed. Choose a map zone, building or mission level to narrow the sample. Zones are sorted by the percentage of complete missions with a match. Equal rates put the larger sample first. A mission counts once if any recovered item name matches the search.

**For names alone, you can close the report right away.** During a manual mission, Salvage Index saves each pickup under the building and mission level as soon as its name finishes appearing. Those items are searchable under **Observed during play**. Leave the report open for the complete scan to capture equipment rolls and count toward find rates.

**Only complete reports count toward find percentages.** If 2 of 10 complete Store reports contain Wire, the find rate is 20%. Spotting Wire on another run makes it searchable immediately and leaves the rate at 20%. If the scan later confirms Wire on that run, the rate becomes 3 of 11. The final quantities replace the live ones for that mission, so the same Wire is counted once.

The extension also automatically reads completed mission reports on the game site. With **Mission Helper 1.5.1** running, the helper opens the report for its free returns, waits for collection and closes it. On manual runs, open the completed **Mission report** when the loot is available. Version 1.6.1 captures the grid in one pass after the first item card is ready. If a card needs extra time, the reader waits for the game to identify it. Once the grid is captured, saving and sharing can finish after you close the report.

Hover, focus or tap a found item to inspect its card. Click to pin it and press Escape to dismiss. Search all or part of an item name and filter by mission level or building. The percentage counts complete recorded missions containing at least one match, divided by all complete recorded missions at that building and selected level. Quantities, resource stacks and storage-full messages are preserved. Partial reads are excluded. Reopening an identical untracked report counts once. Separate witnessed runs have separate IDs.

The shared database receives item names, quantities, building, mission level and an opaque per-report receipt for deduplication. The public search returns counts and observed percentages. Choose **Community finds → Share map zones** to add the in-game district to new missions and previously contributed reports. Older reports with no known district still count toward building rates. Detailed item cards, timestamps and personal mission history stay in **My mission reports**. **Export reports** saves a local JSON backup and **Import reports** merges a backup into the local field log. Imported files do not create community observations.

## Download and extract

The ZIP below installs the unpacked edition. Store editions for Chrome, Brave and Edge are in preparation. Once published, the browser will install approved updates for its store copy automatically. It controls the update timing.

If you already use the ZIP, export any completed reports you want to keep from **Community → My mission reports → Export reports** before switching. Disable the unpacked copy, install the store copy, then use **Import reports**. Bookmarks, recent searches and pending pickups stay with the original installation. In the store edition, choose **Recording → Enable recording and sharing** to resume contributions. [Privacy policy](PRIVACY.md)

1. Download the **Dead-Zone-Salvage-Index** ZIP under **Assets** on the [latest release](https://github.com/pixelgraple/dead-zone-salvage-index/releases/latest) for desktop Brave, Google Chrome or Microsoft Edge.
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

### Hourly update checks

- Salvage Index checks GitHub for the latest stable release automatically every **60 minutes** while the browser is running. The popup can stay closed. After the computer wakes from sleep, the browser can run a missed check. You can also open **Updates → Check now**.
- A **NEW** toolbar badge appears when an update is available. For the GitHub ZIP installation, choose **Download ZIP**, extract it over the original extension folder, then select **Updates → Install a downloaded update → Reload installed files**. This reloads the extension from disk. Your bookmarks and local mission history stay in the same browser profile.
- Automatic installation requires a browser-managed update channel. When the browser has downloaded and staged an update through such a channel, Salvage Index reloads itself to activate it. The GitHub ZIP uses the manual file replacement above. [Chrome’s extension update lifecycle](https://developer.chrome.com/docs/extensions/develop/concepts/extensions-update-lifecycle)
- The reference catalog works offline. Community searches send the item query and selected filters to legends-rpg.com. Bookmarks and recent-item history remain local. Update checks request public release metadata from GitHub.

## Troubleshooting

- **The browser says the manifest is missing.** Open the extracted folder in your file manager. If there’s another folder inside it, go one level deeper until you see `manifest.json`. Choose that folder with **Load unpacked**.
- **The toolbar icon is missing.** Open **Extensions**. In Brave or Chrome, pin **Dead Zone · Salvage Index**. In Edge, choose **Show in toolbar** beside the extension.
- **An older version still appears.** Check the version in the original folder’s `manifest.json`, then use **Reload** on the extension card in the same browser profile.
- **The icon disappears after reload.** Reopen the browser’s extensions page, turn on **Developer mode**, and check that Salvage Index is enabled. Chrome and Brave can disable unpacked extensions on reload when Developer mode is off.

## Using the index

Type an item name to see recycling sources and likely scavenging locations. Exact names open immediately. Arrow keys and Enter select a suggestion. Escape clears a search, and `/` focuses the search field. Brave can open the popup with **Alt+Shift+J** when that shortcut is available.

Search **book** to browse 142 titles and tactics manuals. Each result gives an acquisition hint. Try **challenge books**, **tactics manuals**, or **book anatomy**. Open a title for its sources and use the back link to return to your place. Map examples identify matching containers in original layouts. A mission level appears when the item article documents its scavenging threshold. Some historical and revival-only items have unverified sources.

Search **EXO Battery Unit** for its cache and crafting uses, or **Tactics Page - Defensive** for its book and manual connections.

Choose **Used for** to see documented crafting, compound, and research uses. Cylinder lists the recipe quantities, weapon levels, and bench requirements for Four Shot and Bulldog. Each links to the corresponding wiki recipe.

Search **Christmas chests**, **Thanksgiving**, or **Halloween keys** to browse a holiday collection. Box cards distinguish compatible keys, possible rewards, and documented guaranteed contents. Historical sources describe the original event edition.

Bookmark items to keep them in **Saved**. **Recent** holds the last ten lookups. **Copy list** includes acquisition sources, documented uses, and item conditions. The top-right button opens a reference window beside the game.

The catalog works offline. Source links open the wiki or Revive item directory when selected. Saved items and recent lookups live in the extension’s local storage. The local preview uses its own storage. See `credits.html` for data and font attribution.

For a local preview, open `finder.html` in your browser.
