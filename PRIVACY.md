# Salvage Index privacy policy

Dead Zone · Salvage Index is an unofficial game companion. This policy covers the Microsoft Edge Add-ons and Chrome Web Store editions, including installations in Brave, and describes the differences for the unpacked GitHub edition.

## Item searches

The item catalog, bookmarks and recent-item list are stored in your browser profile. Opening **Community finds** sends the item query and any building, level and exact-match filters to the Salvage Index service at **legends-rpg.com** over HTTPS. When mission recording is enabled, item cards also request community finds for the selected item name. The standalone GitHub edition makes these card lookups by default. Opening a wiki, source or other external link visits that site's website.

## Mission recording and sharing

In the store editions, recording starts when you choose **Recording → Enable recording and sharing** and grant access to the game site. The unpacked GitHub 1.7.0 edition starts recording automatically when it has access to the game site.

The reader uses visible pickup notifications and mission reports on **game.deadzonegame.net**. It saves item details, district, building, mission level and mission timing locally. Pending pickups can also be kept in the game tab's session storage to recover from reloads.

The community service receives item names and quantities, the building type and level, an opaque receipt used to recognize the mission, and a revision number for partial observations. Partial sightings can appear in search results immediately. Only complete reports enter the find-rate calculation. Players see aggregate results. The extension does not send game account names, passwords, cookies, game chat, the game page URL or private item-card text in submissions. There are no advertising or analytics SDKs.

The server receives the network address needed for HTTPS requests. Its submission limiter derives a keyed, hourly identifier from that address to control repeated submissions. Reports are retained to maintain the community index. Uninstalling the extension does not retract earlier submissions.

## Your controls

- In a store copy, open **Recording → Turn off mission recording** to stop capture and pause pending submissions. Turning it on resumes uploads. You can search the catalog and explicitly open Community finds with recording off. In the GitHub edition, disable the extension to stop collection and uploads.
- **Community → My mission reports → Export reports** saves a local backup of your completed reports. Imported backups are used only in your local journal. You can remove bookmarks from their item cards. Removing the extension clears its extension-profile data. Downloaded backups remain wherever you saved them.
- Browser stores manage software updates for store installations. The GitHub edition instead requests the latest public release metadata from GitHub about once per hour.

For questions or a data request, contact the maintainer through the project's [support page](https://github.com/pixelgraple/dead-zone-salvage-index/issues). Issues are public. Keep game credentials, personal details and mission exports out of public posts.
