# Dead Zone · Salvage Index

## Store description

Look up an item in The Last Stand: Dead Zone to see where to find it, what to recycle for it, and which recipes use it. Search for Cylinder to compare recycling sources, type “books” to browse titles, or save an item to find it again. The 2,269-card catalog works offline.

Community finds lets you compare drops by map zone, building type and mission level. If 2 of 10 complete Police Station reports contain an item, its observed find rate there is 20%. You can see the sample size beside the percentage.

Want to contribute? Open Recording and enable recording and sharing. On the Dead Zone game site the extension reads loot as you pick it up and shares the item names, quantities, building type, level and a mission receipt with legends-rpg.com. Live pickups remain searchable. Keep the mission report open through the scan to count toward percentages and save actual equipment rolls. A completed report replaces that mission’s partial sightings. Choose Share map zones to contribute the in-game district. Share item levels and Share item rolls are separate optional settings for future completed reports. Rolls include numeric stats and quality when available. Full cards and your personal mission journal stay in your browser.

An unofficial player-made companion. Historical event rewards and item availability may differ in Dead Zone Revive.

## Listing fields

- Language — English.
- Support — https://github.com/pixelgraple/dead-zone-salvage-index/issues
- Website — https://legends-rpg.com/deadzone-salvage/
- Privacy — https://github.com/pixelgraple/dead-zone-salvage-index/blob/main/PRIVACY.md
- Single purpose — Help players find game items using a searchable salvaging reference and community loot observations.
- Scripting and optional game-site access — Read rendered pickups and reports after the player enables recording. Register the reader for subsequent visits and attach it to an already open game tab.
- Alarms — Retry previously queued community submissions while the browser is open.
- Remote code — All executable JavaScript ships with the extension. The community API returns data as JSON.
- Data disclosures — The reader processes game website content and gameplay activity. Shared fields and network request handling are listed in the privacy policy. The public lookup receives search terms and filters. Saved items and the private journal are local.

## Reviewer walkthrough

1. Open the toolbar icon. Search **Cylinder**, then switch between **Where to find it** and **Used for**. Search **books** to browse titles. These steps work with the game closed.
2. Open **Community finds**. Search an item and filter by building or level. The totals beside each rate show its sample size.
3. Open **Recording**. The setting starts off. To test contributions from a signed-in game tab, enable recording and sharing, grant the game-site permission, then collect loot in a manual mission. Open **Community → My mission reports** for complete reports. Turn off recording on the Recording page.

## Uploads and future updates

From the repository root run `python store/package.py dist`. Upload the single ZIP ending in `-stores.zip` to the Chrome Web Store and Microsoft Edge Add-ons. The ZIP keeps the manifest at its root. Each store supplies its own signing identity and update service. No publisher credentials are packaged.

For subsequent releases, increase the manifest version and upload the new store ZIP to **both existing listings**. Once each store approves and publishes its update, the browser rolls it out. Publishing a GitHub release alone updates only the unpacked edition’s release notification.
