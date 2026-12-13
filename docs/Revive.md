# Revive item database

[Download the SQLite snapshot for 1.13.0](https://github.com/pixelgraple/dead-zone-salvage-index/releases/download/v1.13.0/Dead-Zone-Revive-Items.sqlite) or [browse the same entries in the field guide](https://kluxai.org/deadzone/). The extension includes its own offline copy of the relevant data.

The snapshot comes from the English [Dead Zone Revive item list](https://deadzonegame.net/items) on December 13, 2026. The `snapshot` table contains the date and source hash. Images belong to the game’s rights holders. This is a fan project.

| Table or view | Contents |
| --- | --- |
| `items` | One row per public item ID. Includes the source name, matching `catalog_name`, quality, level bounds, stack, price, image URL and source record as JSON. |
| `equipment` | View of weapons, clothing and gear with commonly compared stats. The vest flag comes from the original game's gear class matched by ID. |
| `stats` | One row per published stat, including display text, a numeric value or a min–max pair and any published unit. A percentage of 30% is stored as 30. |
| `images` | Deduplicated icons keyed by SHA-256. The `bytes` column contains the image. Five missing HC-LR component images have a null key in `items`. |
| `locations` | Building or area labels from the item directory. Community drop rates are separate. |
| `supplies` | Links between an item and its ingredients, recycling outputs or source boxes. |
| `crafting` and `offers` | Bench level, fees, limited availability, store quantity, level and price where provided. |

Use IDs for joins. Several game IDs can have the same name, and multiple book editions can appear on one card. A missing maximum stays null. A single published bonus is stored in `value`. Random modifier ranges cannot be inferred from it.

To list armor with its available levels and bonuses, open the file in SQLite and run

```sql
SELECT catalog_name, level_min, level_max, health_pct, projectile_resistance_pct
FROM equipment
WHERE is_vest = 1
ORDER BY projectile_resistance_pct DESC, catalog_name
```

To view all published stat lines on the Body Armor card, run

```sql
SELECT i.catalog_name, s.stat, s.display_value
FROM items AS i
JOIN stats AS s ON s.item_id = i.id
WHERE i.catalog_name = 'Body Armor'
```
