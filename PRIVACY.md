# Salvage Index privacy policy

Dead Zone · Salvage Index is an unofficial game companion. This policy covers the Microsoft Edge Add-ons and Chrome Web Store editions, including installations in Brave, and describes the differences for the unpacked GitHub edition.

## Optional DZ Wiki chat

When you send a message, the extension sends your question and recent chat turns, including resolved game topics, to **https://kluxai.org/deadzone/api/chat**. This lets the service follow the conversation within an 8,192-token context window. The service uses game records and the same reference sources as DZ Wiki on Discord. It keeps no conversation transcript and posts nothing to Discord. The server uses the connection IP temporarily to limit traffic. The chat request omits credentials, game data, saved reports and screenshots. Keep personal information out of your messages.

Your browser stores the current conversation and unsent draft locally. **Clear chat** removes them. Chat also discards the saved conversation and draft when reopened after 24 hours of inactivity. The web guide and the extension keep separate conversations.

## Item searches

The Revive snapshot and item pictures load from the extension, including while offline. Opening a game image or source link visits the original site. Opening Field guide from a results list passes the search terms, selected level range, stat sort and any armor category filter to kluxai.org.

Fair Trade searches run locally against the bundled trade history and any catalog you import. The import contains item names, exchange terms, dates, outcomes and Discord message references. The extension saves imports in this browser. Opening an evidence link visits Discord.

The item catalog, bookmarks and recent-item list are stored in your browser profile. Opening **Community finds** sends the item query and any zone, building, level and exact-match filters to the Salvage Index service at **legends-rpg.com** over HTTPS. Item cards request aggregate finds for the selected name and level range. Browsing or filtering the directory can request reported item names. Searching works independently of recording. The Field guide link opens the selected item on kluxai.org with its name and level filters when you click it. Other source links open their respective sites. The theme, fonts, and illustrations load from the extension package.

## Mission recording and sharing

In the store editions, recording starts when you choose **Recording → Enable recording and sharing** and grant access to the game site. The unpacked GitHub edition starts recording automatically when it has access to the game site.

The reader uses visible pickup notifications and mission reports on **game.deadzonegame.net**. It saves item details, district, building, mission level and mission timing locally. Pending pickups can also be kept in the game tab's session storage to recover from reloads.

**Share map zones** is off by default. Enabling it adds the in-game district to new submissions and previously contributed reports that still have a matching local receipt. Turning it off stops future zone sharing. Public rankings use only complete reports with a recorded district.

**Share item levels** is off by default. When enabled, future complete reports include the numeric levels printed on item cards. Older reports and live pickups do not supply those levels.

**Share item rolls** is a separate option, off by default. It requires item-level sharing. Enabling it adds recognized numeric equipment stats and a quality label when available to future complete submissions. The service associates each observation with the reported item and level. Public lookups send the selected item name and return observed ranges and counts by item level, displayed name and quality. A range can reflect just one drop. Item images and raw tooltip text stay in this browser. Earlier scans stay local unless you explicitly choose **Share this report’s rolls** and confirm for a previously contributed report. That sends its opaque receipt and recognized numeric rolls, including item names, levels and quality, to fill a missing set once. It requires a matching completed contribution with item levels. Imported logs cannot use that control. **Mine** includes readable cards in previously saved and imported complete reports. Turning off either option removes unsent rolls from the queue and stops future roll sharing. It does not remove previous contributions.

The community service receives item names and quantities, the building type and level, an opaque receipt used to recognize the mission, and a revision number for partial observations. Partial sightings can appear in search results immediately. Only complete reports enter the find-rate calculation. Players see aggregate results. The extension does not send game account names, passwords, cookies, game chat, the game page URL or private item-card text in submissions. There are no advertising or analytics SDKs.

The server receives the network address needed for HTTPS requests. Its submission limiter derives a keyed, hourly identifier from that address to control repeated submissions. Reports are retained to maintain the community index. Uninstalling the extension does not retract earlier submissions.

## Your controls

- In a store copy, open **Recording → Turn off mission recording** to stop capture and pause pending submissions. Turning it on resumes uploads. You can search the catalog and explicitly open Community finds with recording off. In the GitHub edition, disable the extension to stop collection and uploads.
- **Community → My mission reports → Export reports** saves a local backup of your completed reports. Imported backups are used only in your local journal. You can remove bookmarks from their item cards. Removing the extension clears its extension-profile data. Downloaded backups remain wherever you saved them.
- Browser stores manage software updates for store installations. The GitHub edition instead requests the latest public release metadata from GitHub about once per hour.

For questions or a data request, contact the maintainer through the project's [support page](https://github.com/pixelgraple/dead-zone-salvage-index/issues). Issues are public. Keep game credentials, personal details and mission exports out of public posts.
