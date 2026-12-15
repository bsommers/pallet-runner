# Looks and styles (reusable)

Game-factory **render presets** (`styles.apply`, `config/style.json`) are separate from library **`look`** assets.

`look` assets store reusable visual identity packs — art styles, armor, clothing, uniforms — for further specification and cross-game expansion **without** baking a character face.

## Saved looks (from Gemini)

| Id | Kind | Handle | Palette |
|---|---|---|---|
| `look.inked-feudal-character-art` | art-style | `@inked_feudal_character_art` | `#2B282C` `#9E2A2B` `#4A3566` `#D4A84F` |
| `look.shogun-samurai-armor` | armor | `@shogun_samurai_armor` | `#262428` `#9E2A2B` `#4B3468` `#D5A951` |
| `look.mams-club-cyber-shinobi-uniform` | uniform | `@mams_club_cyber_shinobi_uniform` | `#1E4D8C` `#1A2230` `#2C2F36` `#D4AF37` |

Compose: art-style + armor/uniform in one prompt or generator job.

## Candidates to extract next

- Kiko herbologist gear → `look.herbologist-apothecary`
- Benkai heavy courier armor → `look.heavy-courier-armor`

## Schema

Type enum value: `look` in game-factory `asset.schema.json` / `library.schema.json`, with optional block:

```json
"look": {
  "kind": "art-style|armor|clothing|uniform|accessory|set",
  "guidelines": "...",
  "palette": ["#RRGGBB"],
  "combineWith": ["look.other-id"],
  "slots": ["vest", "badge", "..."]
}
```
