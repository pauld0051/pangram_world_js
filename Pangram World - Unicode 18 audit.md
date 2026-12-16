# Pangram World: Unicode 18.0 emoji and symbol audit

Audit date: 16 December 2026. Snapshot: pangram-world-2026-12-16_175528.zip (1,710 archive entries including directories). The 29 HTML files under symbols_pages were inspected; their local script and stylesheet references resolve inside the ZIP. Git history was read without changing the repository.

## Findings and scope

4914 emoji/flag cards (including 213 flag data records) were found across the fourteen emoji pages, plus 372 cards across gender_and_sex, writing_symbols, runic_letters and zodiac_symbols. The flag JavaScript's runtime correction for French Polynesia was accounted for. There are intentional overlaps among pages. All 4,701 static emoji buttons inspected had matching copy/display strings and no duplicate in-page values or IDs. The flag page has duplicate IDs for Greenland and United Nations. Source comparison excludes dynamic non-emoji tables such as arrows, mathematics and alchemy; some text-style equivalents of missing emoji may already be available there. This is a source/code-point audit, not a live browser rendering test.

Official Unicode 18.0 emoji-test.txt was used as the comparison: all 5,426 lines retrieved, 3,963 fully qualified sequences parsed. Comparison treats U+FE0F/FE0E differences as present for coverage, but exact qualification is audited separately. It does not conflate distinct skin-tone, gender or ZWJ sequences.

| Group | Official fully qualified | Exact | Present ignoring presentation selectors | Absent |
|---|---:|---:|---:|---:|
| Smileys & Emotion | 172 | 158 | 158 | 14 |
| People & Body | 2430 | 2260 | 2260 | 170 |
| Animals & Nature | 161 | 157 | 157 | 4 |
| Food & Drink | 132 | 130 | 130 | 2 |
| Travel & Places | 221 | 218 | 218 | 3 |
| Activities | 85 | 80 | 82 | 3 |
| Objects | 268 | 264 | 264 | 4 |
| Symbols | 224 | 67 | 75 | 149 |
| Flags | 270 | 210 | 210 | 60 |
| Total | 3963 | 3544 | 3554 | 409 |

## Restore first

- Git commit d4a2448 removed monarch butterfly (U+1FACC) from emoji_animals.html. Restore the button immediately after ordinary butterfly. Its JavaScript reads buttons from the HTML; no JS change needed.
- Git commit 94e6cbf removed three alchemical code points: U+1CED2 (oil inverted), U+1CED3 (Moon–Jupiter), U+1CED4 (salt of tartar). Reinsert the two substance entries and one miscellaneous entry in scripts/symbols/alchemy_letters.js after adding a font with Unicode 18 coverage. The current HTML still claims the three are present.
- Currency: U+20C2 (Maldivian rufiyaa) is absent; the Rf abbreviation remains. U+20C3 and U+20C4 are already present but depend on native fonts. Keep the abbreviations as alternatives. U+20C0 and U+20C1 also deserve explicit coverage.
- Unicode 17 upper Unifont is already bundled, but its @font-face is scoped to four asteroids. Update to Unifont 18.0.02 and load narrow ranges for new upper-plane symbols and the BMP currency signs. Do not equate cmap presence with genuine glyph support: font placeholders can also map to code points.
- Noto Color Emoji is named locally on thirteen HTML-based emoji pages, but not loaded as a webfont. Self-host Noto-COLRv1.ttf from the official Unicode 18.0 Noto release, and retain the OFL license. Scope to the emoji glyph spans, not headings or text. Test in Edge/Chrome and another browser, especially sequences and flags. Preserve Unicode in each data attribute; typography does not travel with copied plain text.
- Flag preview currently fetches pinned Twemoji SVG files from jsDelivr (v15.1.0); copies the Unicode, not the image. French Polynesia's data is wrong (FR), corrected at render time to PF; normalise source data. Two duplicate DOM IDs should be deduplicated. A later flags rebuild should rely on the official Unicode list, local assets/font, and a name/code search. Preserve relevant image/font licenses.

## Version-specific gaps

All 19 Emoji 18.0 fully qualified entries are absent (nine base characters plus ten thumb variants). Of the 163 Emoji 17.0 additions, 161 are absent as distinct sequences: orca and trombone are present. The principal remaining 17.0 entries are distorted face, fight cloud, hairy creature, ballet dancer, landslide, treasure chest, and newer skin-tone combinations for paired people. Use official data, not custom-built combinations.

## Recommended new pages / layout

1. Emoji symbols: signs, arrow buttons, playback controls, religious/emblem symbols, keycaps, enclosed buttons and geometric shapes. Existing text arrows, mathematics, borders and writing tools should remain; emoji versions are separate presentation choices. For colour accessibility, show names beneath colour-coded shapes.
2. Flags: complete official flag sequences rather than just sovereign nations; correct duplicate IDs and runtime hacks.
3. Nature/plant emojis: add missing nest variants and leafless tree under the existing flora/animal page(s); a separate page is optional, not essential.
4. Musical notation and games: optional additional Unicode text-symbol pages (musical notation, chess, dice, playing cards, geometric shapes). Do not confuse text glyphs with colour emoji. Check each range in the appropriate font before publishing.
5. Consolidate future static HTML generation from a version-pinned data source and retain the existing DOM readers, filters, accessible names, and copy functions. The people page alone is more than 1.2 MB uncompressed; generated static HTML is SEO-friendly but should be maintained from data rather than hand-editing thousands of cards.

## Exact-presentation differences

These ten existing entries are not exact fully qualified sequences in the reviewed cards (some text presentations are intentional). Add emoji versions separately if helpful; do not overwrite text copyright, trademark, gender signs or standard symbols solely for emoji completeness.

| Code point(s) | Official short name |
|---|---|
| 26BE | baseball |
| 26F3 | flag in hole |
| 2640 FE0F | female sign |
| 2642 FE0F | male sign |
| 26A7 FE0F | transgender symbol |
| 203C FE0F | double exclamation mark |
| 2049 FE0F | exclamation question mark |
| 00A9 FE0F | copyright |
| 00AE FE0F | registered |
| 2122 FE0F | trade mark |

## Missing entries (244 untoned sequences)

The full list below is a coverage queue, not a claim that every item needs its own separate site card. A text equivalent may exist in a dynamic symbol page not counted here. The 165 remaining tone-bearing sequences are listed separately to make systematic additions easier.

### Smileys & Emotion (14)

| Code point(s) | Short name | Emoji version |
|---|---|---|
| 1FAEB | cracking face | E18.0 |
| 1FAE9 | face with bags under eyes | E16.0 |
| 1FAEA | distorted face | E17.0 |
| 1F4AF | hundred points | E0.6 |
| 1F4A2 | anger symbol | E0.6 |
| 1FAEF | fight cloud | E17.0 |
| 1F4A5 | collision | E0.6 |
| 1F573 FE0F | hole | E0.7 |
| 1F4AC | speech balloon | E0.6 |
| 1F441 FE0F 200D 1F5E8 FE0F | eye in speech bubble | E2.0 |
| 1F5E8 FE0F | left speech bubble | E2.0 |
| 1F5EF FE0F | right anger bubble | E0.7 |
| 1F4AD | thought balloon | E1.0 |
| 1F4A4 | ZZZ | E0.6 |

### People & Body (5)

| Code point(s) | Short name | Emoji version |
|---|---|---|
| 1FAF9 | leftwards thumb sign | E18.0 |
| 1FAFA | rightwards thumb sign | E18.0 |
| 1FAC8 | hairy creature | E17.0 |
| 1F9D1 200D 1FA70 | ballet dancer | E17.0 |
| 1FAC6 | fingerprint | E16.0 |

### Animals & Nature (4)

| Code point(s) | Short name | Emoji version |
|---|---|---|
| 1FACC | monarch butterfly | E18.0 |
| 1FAB9 | empty nest | E14.0 |
| 1FABA | nest with eggs | E14.0 |
| 1FABE | leafless tree | E16.0 |

### Food & Drink (2)

| Code point(s) | Short name | Emoji version |
|---|---|---|
| 1FADD | pickle | E18.0 |
| 1FADC | root vegetable | E16.0 |

### Travel & Places (3)

| Code point(s) | Short name | Emoji version |
|---|---|---|
| 1F6D8 | landslide | E17.0 |
| 1F6D9 | lighthouse | E18.0 |
| 1FA8B | meteor | E18.0 |

### Activities (3)

| Code point(s) | Short name | Emoji version |
|---|---|---|
| 1F9E8 | firecracker | E11.0 |
| 1F52B | water pistol | E0.6 |
| 1FA86 | nesting dolls | E13.0 |

### Objects (4)

| Code point(s) | Short name | Emoji version |
|---|---|---|
| 1FA89 | harp | E16.0 |
| 1FA8E | treasure chest | E17.0 |
| 1FA8C | eraser | E18.0 |
| 1FA8D | net with handle | E18.0 |

### Symbols (149)

| Code point(s) | Short name | Emoji version |
|---|---|---|
| 1F3E7 | ATM sign | E0.6 |
| 1F4F5 | no mobile phones | E1.0 |
| 1F51E | no one under eighteen | E0.6 |
| 2B06 FE0F | up arrow | E0.6 |
| 2197 FE0F | up-right arrow | E0.6 |
| 27A1 FE0F | right arrow | E0.6 |
| 2198 FE0F | down-right arrow | E0.6 |
| 2B07 FE0F | down arrow | E0.6 |
| 2199 FE0F | down-left arrow | E0.6 |
| 2B05 FE0F | left arrow | E0.6 |
| 2196 FE0F | up-left arrow | E0.6 |
| 2195 FE0F | up-down arrow | E0.6 |
| 2194 FE0F | left-right arrow | E0.6 |
| 21A9 FE0F | right arrow curving left | E0.6 |
| 21AA FE0F | left arrow curving right | E0.6 |
| 2934 FE0F | right arrow curving up | E0.6 |
| 2935 FE0F | right arrow curving down | E0.6 |
| 1F503 | clockwise vertical arrows | E0.6 |
| 1F504 | counterclockwise arrows button | E1.0 |
| 1F519 | BACK arrow | E0.6 |
| 1F51A | END arrow | E0.6 |
| 1F51B | ON! arrow | E0.6 |
| 1F51C | SOON arrow | E0.6 |
| 1F51D | TOP arrow | E0.6 |
| 1F6D0 | place of worship | E1.0 |
| 269B FE0F | atom symbol | E1.0 |
| 1F549 FE0F | om | E0.7 |
| 2721 FE0F | star of David | E0.7 |
| 2638 FE0F | wheel of dharma | E0.7 |
| 262F FE0F | yin yang | E0.7 |
| 271D FE0F | latin cross | E0.7 |
| 2626 FE0F | orthodox cross | E1.0 |
| 262A FE0F | star and crescent | E0.7 |
| 262E FE0F | peace symbol | E1.0 |
| 1F54E | menorah | E1.0 |
| 1F52F | dotted six-pointed star | E0.6 |
| 1FAAF | khanda | E15.0 |
| 1F500 | shuffle tracks button | E1.0 |
| 1F501 | repeat button | E1.0 |
| 1F502 | repeat single button | E1.0 |
| 25B6 FE0F | play button | E0.6 |
| 23E9 | fast-forward button | E0.6 |
| 23ED FE0F | next track button | E0.7 |
| 23EF FE0F | play or pause button | E1.0 |
| 25C0 FE0F | reverse button | E0.6 |
| 23EA | fast reverse button | E0.6 |
| 23EE FE0F | last track button | E0.7 |
| 1F53C | upwards button | E0.6 |
| 23EB | fast up button | E0.6 |
| 1F53D | downwards button | E0.6 |
| 23EC | fast down button | E0.6 |
| 23F8 FE0F | pause button | E0.7 |
| 23F9 FE0F | stop button | E0.7 |
| 23FA FE0F | record button | E0.7 |
| 23CF FE0F | eject button | E1.0 |
| 1F3A6 | cinema | E0.6 |
| 1F505 | dim button | E1.0 |
| 1F506 | bright button | E1.0 |
| 1F4F6 | antenna bars | E0.6 |
| 1F6DC | wireless | E15.0 |
| 1F4F3 | vibration mode | E0.6 |
| 1F4F4 | mobile phone off | E0.6 |
| 1F7F0 | heavy equals sign | E14.0 |
| 267E FE0F | infinity | E11.0 |
| 3030 FE0F | wavy dash | E0.6 |
| 1F4B1 | currency exchange | E0.6 |
| 1F4B2 | heavy dollar sign | E0.6 |
| 267B FE0F | recycling symbol | E0.6 |
| 269C FE0F | fleur-de-lis | E1.0 |
| 1F531 | trident emblem | E0.6 |
| 1F4DB | name badge | E0.6 |
| 1F530 | Japanese symbol for beginner | E0.6 |
| 2B55 | hollow red circle | E0.6 |
| 27B0 | curly loop | E0.6 |
| 27BF | double curly loop | E1.0 |
| 303D FE0F | part alternation mark | E0.6 |
| 2733 FE0F | eight-spoked asterisk | E0.6 |
| 2734 FE0F | eight-pointed star | E0.6 |
| 2747 FE0F | sparkle | E0.6 |
| 1FADF | splatter | E16.0 |
| 0023 FE0F 20E3 | keycap: # | E0.6 |
| 002A FE0F 20E3 | keycap: * | E2.0 |
| 0030 FE0F 20E3 | keycap: 0 | E0.6 |
| 0031 FE0F 20E3 | keycap: 1 | E0.6 |
| 0032 FE0F 20E3 | keycap: 2 | E0.6 |
| 0033 FE0F 20E3 | keycap: 3 | E0.6 |
| 0034 FE0F 20E3 | keycap: 4 | E0.6 |
| 0035 FE0F 20E3 | keycap: 5 | E0.6 |
| 0036 FE0F 20E3 | keycap: 6 | E0.6 |
| 0037 FE0F 20E3 | keycap: 7 | E0.6 |
| 0038 FE0F 20E3 | keycap: 8 | E0.6 |
| 0039 FE0F 20E3 | keycap: 9 | E0.6 |
| 1F51F | keycap: 10 | E0.6 |
| 1F520 | input latin uppercase | E0.6 |
| 1F521 | input latin lowercase | E0.6 |
| 1F522 | input numbers | E0.6 |
| 1F523 | input symbols | E0.6 |
| 1F524 | input latin letters | E0.6 |
| 1F191 | CL button | E0.6 |
| 1F194 | ID button | E0.6 |
| 24C2 FE0F | circled M | E0.6 |
| 1F19A | VS button | E0.6 |
| 1F201 | Japanese “here” button | E0.6 |
| 1F202 FE0F | Japanese “service charge” button | E0.6 |
| 1F237 FE0F | Japanese “monthly amount” button | E0.6 |
| 1F236 | Japanese “not free of charge” button | E0.6 |
| 1F22F | Japanese “reserved” button | E0.6 |
| 1F250 | Japanese “bargain” button | E0.6 |
| 1F239 | Japanese “discount” button | E0.6 |
| 1F21A | Japanese “free of charge” button | E0.6 |
| 1F232 | Japanese “prohibited” button | E0.6 |
| 1F251 | Japanese “acceptable” button | E0.6 |
| 1F238 | Japanese “application” button | E0.6 |
| 1F234 | Japanese “passing grade” button | E0.6 |
| 1F233 | Japanese “vacancy” button | E0.6 |
| 3297 FE0F | Japanese “congratulations” button | E0.6 |
| 3299 FE0F | Japanese “secret” button | E0.6 |
| 1F23A | Japanese “open for business” button | E0.6 |
| 1F235 | Japanese “no vacancy” button | E0.6 |
| 1F7E0 | orange circle | E12.0 |
| 1F7E1 | yellow circle | E12.0 |
| 1F535 | blue circle | E0.6 |
| 1F7E3 | purple circle | E12.0 |
| 1F7E4 | brown circle | E12.0 |
| 26AB | black circle | E0.6 |
| 1F7E5 | red square | E12.0 |
| 1F7E7 | orange square | E12.0 |
| 1F7E8 | yellow square | E12.0 |
| 1F7E9 | green square | E12.0 |
| 1F7E6 | blue square | E12.0 |
| 1F7EA | purple square | E12.0 |
| 1F7EB | brown square | E12.0 |
| 2B1B | black large square | E0.6 |
| 2B1C | white large square | E0.6 |
| 25FC FE0F | black medium square | E0.6 |
| 25FB FE0F | white medium square | E0.6 |
| 25FE | black medium-small square | E0.6 |
| 25FD | white medium-small square | E0.6 |
| 25AA FE0F | black small square | E0.6 |
| 25AB FE0F | white small square | E0.6 |
| 1F536 | large orange diamond | E0.6 |
| 1F537 | large blue diamond | E0.6 |
| 1F538 | small orange diamond | E0.6 |
| 1F539 | small blue diamond | E0.6 |
| 1F53A | red triangle pointed up | E0.6 |
| 1F53B | red triangle pointed down | E0.6 |
| 1F4A0 | diamond with a dot | E0.6 |
| 1F533 | white square button | E0.6 |
| 1F532 | black square button | E0.6 |

### Flags (60)

| Code point(s) | Short name | Emoji version |
|---|---|---|
| 1F6A9 | triangular flag | E0.6 |
| 1F38C | crossed flags | E0.6 |
| 1F1E6 1F1E8 | flag: Ascension Island | E2.0 |
| 1F1E6 1F1EC | flag: Antigua & Barbuda | E2.0 |
| 1F1E6 1F1EE | flag: Anguilla | E2.0 |
| 1F1E6 1F1FD | flag: Åland Islands | E2.0 |
| 1F1E7 1F1E7 | flag: Barbados | E2.0 |
| 1F1E7 1F1F1 | flag: St. Barthélemy | E2.0 |
| 1F1E7 1F1F8 | flag: Bahamas | E2.0 |
| 1F1E7 1F1FB | flag: Bouvet Island | E2.0 |
| 1F1E8 1F1E8 | flag: Cocos (Keeling) Islands | E2.0 |
| 1F1E8 1F1EC | flag: Congo - Brazzaville | E2.0 |
| 1F1E8 1F1F5 | flag: Clipperton Island | E2.0 |
| 1F1E8 1F1F6 | flag: Sark | E16.0 |
| 1F1E8 1F1FA | flag: Cuba | E2.0 |
| 1F1E8 1F1FD | flag: Christmas Island | E2.0 |
| 1F1E9 1F1EC | flag: Diego Garcia | E2.0 |
| 1F1E9 1F1F2 | flag: Dominica | E2.0 |
| 1F1E9 1F1F4 | flag: Dominican Republic | E2.0 |
| 1F1EA 1F1E6 | flag: Ceuta & Melilla | E2.0 |
| 1F1EA 1F1ED | flag: Western Sahara | E2.0 |
| 1F1EB 1F1F0 | flag: Falkland Islands | E2.0 |
| 1F1EC 1F1E9 | flag: Grenada | E2.0 |
| 1F1EC 1F1EC | flag: Guernsey | E2.0 |
| 1F1EC 1F1F8 | flag: South Georgia & South Sandwich Islands | E2.0 |
| 1F1EC 1F1FA | flag: Guam | E2.0 |
| 1F1ED 1F1F2 | flag: Heard Island & McDonald Islands | E2.0 |
| 1F1ED 1F1F9 | flag: Haiti | E2.0 |
| 1F1EE 1F1E8 | flag: Canary Islands | E2.0 |
| 1F1EE 1F1F2 | flag: Isle of Man | E2.0 |
| 1F1EE 1F1F4 | flag: British Indian Ocean Territory | E2.0 |
| 1F1EF 1F1EA | flag: Jersey | E2.0 |
| 1F1EF 1F1F2 | flag: Jamaica | E2.0 |
| 1F1F0 1F1F3 | flag: St. Kitts & Nevis | E2.0 |
| 1F1F0 1F1FE | flag: Cayman Islands | E2.0 |
| 1F1F1 1F1E8 | flag: St. Lucia | E2.0 |
| 1F1F2 1F1EB | flag: St. Martin | E2.0 |
| 1F1F2 1F1ED | flag: Marshall Islands | E2.0 |
| 1F1F2 1F1F5 | flag: Northern Mariana Islands | E2.0 |
| 1F1F2 1F1F6 | flag: Martinique | E2.0 |
| 1F1F2 1F1F8 | flag: Montserrat | E2.0 |
| 1F1F3 1F1EB | flag: Norfolk Island | E2.0 |
| 1F1F3 1F1FA | flag: Niue | E2.0 |
| 1F1F5 1F1F3 | flag: Pitcairn Islands | E2.0 |
| 1F1F7 1F1EA | flag: Réunion | E2.0 |
| 1F1F8 1F1ED | flag: St. Helena, Ascension & Tristan da Cunha | E2.0 |
| 1F1F8 1F1EF | flag: Svalbard & Jan Mayen | E2.0 |
| 1F1F9 1F1E6 | flag: Tristan da Cunha | E2.0 |
| 1F1F9 1F1E8 | flag: Turks & Caicos Islands | E2.0 |
| 1F1F9 1F1EB | flag: French Southern and Antarctic Lands | E2.0 |
| 1F1F9 1F1F1 | flag: Timor-Leste | E2.0 |
| 1F1F9 1F1F7 | flag: Türkiye | E2.0 |
| 1F1F9 1F1F9 | flag: Trinidad & Tobago | E2.0 |
| 1F1FA 1F1E6 | flag: Ukraine | E2.0 |
| 1F1FA 1F1F2 | flag: U.S. Outlying Islands | E2.0 |
| 1F1FB 1F1E6 | flag: Vatican City | E2.0 |
| 1F1FB 1F1E8 | flag: St. Vincent & Grenadines | E2.0 |
| 1F1FB 1F1EC | flag: British Virgin Islands | E2.0 |
| 1F1FB 1F1EE | flag: U.S. Virgin Islands | E2.0 |
| 1F1FE 1F1F9 | flag: Mayotte | E2.0 |

## Missing tone-bearing sequences (165)

| Code point(s) | Short name | Emoji version |
|---|---|---|
| 1FAF9 1F3FB | leftwards thumb sign: light skin tone | E18.0 |
| 1FAF9 1F3FC | leftwards thumb sign: medium-light skin tone | E18.0 |
| 1FAF9 1F3FD | leftwards thumb sign: medium skin tone | E18.0 |
| 1FAF9 1F3FE | leftwards thumb sign: medium-dark skin tone | E18.0 |
| 1FAF9 1F3FF | leftwards thumb sign: dark skin tone | E18.0 |
| 1FAFA 1F3FB | rightwards thumb sign: light skin tone | E18.0 |
| 1FAFA 1F3FC | rightwards thumb sign: medium-light skin tone | E18.0 |
| 1FAFA 1F3FD | rightwards thumb sign: medium skin tone | E18.0 |
| 1FAFA 1F3FE | rightwards thumb sign: medium-dark skin tone | E18.0 |
| 1FAFA 1F3FF | rightwards thumb sign: dark skin tone | E18.0 |
| 1F9D1 1F3FB 200D 1FA70 | ballet dancer: light skin tone | E17.0 |
| 1F9D1 1F3FC 200D 1FA70 | ballet dancer: medium-light skin tone | E17.0 |
| 1F9D1 1F3FD 200D 1FA70 | ballet dancer: medium skin tone | E17.0 |
| 1F9D1 1F3FE 200D 1FA70 | ballet dancer: medium-dark skin tone | E17.0 |
| 1F9D1 1F3FF 200D 1FA70 | ballet dancer: dark skin tone | E17.0 |
| 1F46F 1F3FB | people with bunny ears: light skin tone | E17.0 |
| 1F46F 1F3FC | people with bunny ears: medium-light skin tone | E17.0 |
| 1F46F 1F3FD | people with bunny ears: medium skin tone | E17.0 |
| 1F46F 1F3FE | people with bunny ears: medium-dark skin tone | E17.0 |
| 1F46F 1F3FF | people with bunny ears: dark skin tone | E17.0 |
| 1F46F 1F3FB 200D 2642 FE0F | men with bunny ears: light skin tone | E17.0 |
| 1F46F 1F3FC 200D 2642 FE0F | men with bunny ears: medium-light skin tone | E17.0 |
| 1F46F 1F3FD 200D 2642 FE0F | men with bunny ears: medium skin tone | E17.0 |
| 1F46F 1F3FE 200D 2642 FE0F | men with bunny ears: medium-dark skin tone | E17.0 |
| 1F46F 1F3FF 200D 2642 FE0F | men with bunny ears: dark skin tone | E17.0 |
| 1F46F 1F3FB 200D 2640 FE0F | women with bunny ears: light skin tone | E17.0 |
| 1F46F 1F3FC 200D 2640 FE0F | women with bunny ears: medium-light skin tone | E17.0 |
| 1F46F 1F3FD 200D 2640 FE0F | women with bunny ears: medium skin tone | E17.0 |
| 1F46F 1F3FE 200D 2640 FE0F | women with bunny ears: medium-dark skin tone | E17.0 |
| 1F46F 1F3FF 200D 2640 FE0F | women with bunny ears: dark skin tone | E17.0 |
| 1F9D1 1F3FB 200D 1F430 200D 1F9D1 1F3FC | people with bunny ears: light skin tone, medium-light skin tone | E17.0 |
| 1F9D1 1F3FB 200D 1F430 200D 1F9D1 1F3FD | people with bunny ears: light skin tone, medium skin tone | E17.0 |
| 1F9D1 1F3FB 200D 1F430 200D 1F9D1 1F3FE | people with bunny ears: light skin tone, medium-dark skin tone | E17.0 |
| 1F9D1 1F3FB 200D 1F430 200D 1F9D1 1F3FF | people with bunny ears: light skin tone, dark skin tone | E17.0 |
| 1F9D1 1F3FC 200D 1F430 200D 1F9D1 1F3FB | people with bunny ears: medium-light skin tone, light skin tone | E17.0 |
| 1F9D1 1F3FC 200D 1F430 200D 1F9D1 1F3FD | people with bunny ears: medium-light skin tone, medium skin tone | E17.0 |
| 1F9D1 1F3FC 200D 1F430 200D 1F9D1 1F3FE | people with bunny ears: medium-light skin tone, medium-dark skin tone | E17.0 |
| 1F9D1 1F3FC 200D 1F430 200D 1F9D1 1F3FF | people with bunny ears: medium-light skin tone, dark skin tone | E17.0 |
| 1F9D1 1F3FD 200D 1F430 200D 1F9D1 1F3FB | people with bunny ears: medium skin tone, light skin tone | E17.0 |
| 1F9D1 1F3FD 200D 1F430 200D 1F9D1 1F3FC | people with bunny ears: medium skin tone, medium-light skin tone | E17.0 |
| 1F9D1 1F3FD 200D 1F430 200D 1F9D1 1F3FE | people with bunny ears: medium skin tone, medium-dark skin tone | E17.0 |
| 1F9D1 1F3FD 200D 1F430 200D 1F9D1 1F3FF | people with bunny ears: medium skin tone, dark skin tone | E17.0 |
| 1F9D1 1F3FE 200D 1F430 200D 1F9D1 1F3FB | people with bunny ears: medium-dark skin tone, light skin tone | E17.0 |
| 1F9D1 1F3FE 200D 1F430 200D 1F9D1 1F3FC | people with bunny ears: medium-dark skin tone, medium-light skin tone | E17.0 |
| 1F9D1 1F3FE 200D 1F430 200D 1F9D1 1F3FD | people with bunny ears: medium-dark skin tone, medium skin tone | E17.0 |
| 1F9D1 1F3FE 200D 1F430 200D 1F9D1 1F3FF | people with bunny ears: medium-dark skin tone, dark skin tone | E17.0 |
| 1F9D1 1F3FF 200D 1F430 200D 1F9D1 1F3FB | people with bunny ears: dark skin tone, light skin tone | E17.0 |
| 1F9D1 1F3FF 200D 1F430 200D 1F9D1 1F3FC | people with bunny ears: dark skin tone, medium-light skin tone | E17.0 |
| 1F9D1 1F3FF 200D 1F430 200D 1F9D1 1F3FD | people with bunny ears: dark skin tone, medium skin tone | E17.0 |
| 1F9D1 1F3FF 200D 1F430 200D 1F9D1 1F3FE | people with bunny ears: dark skin tone, medium-dark skin tone | E17.0 |
| 1F468 1F3FB 200D 1F430 200D 1F468 1F3FC | men with bunny ears: light skin tone, medium-light skin tone | E17.0 |
| 1F468 1F3FB 200D 1F430 200D 1F468 1F3FD | men with bunny ears: light skin tone, medium skin tone | E17.0 |
| 1F468 1F3FB 200D 1F430 200D 1F468 1F3FE | men with bunny ears: light skin tone, medium-dark skin tone | E17.0 |
| 1F468 1F3FB 200D 1F430 200D 1F468 1F3FF | men with bunny ears: light skin tone, dark skin tone | E17.0 |
| 1F468 1F3FC 200D 1F430 200D 1F468 1F3FB | men with bunny ears: medium-light skin tone, light skin tone | E17.0 |
| 1F468 1F3FC 200D 1F430 200D 1F468 1F3FD | men with bunny ears: medium-light skin tone, medium skin tone | E17.0 |
| 1F468 1F3FC 200D 1F430 200D 1F468 1F3FE | men with bunny ears: medium-light skin tone, medium-dark skin tone | E17.0 |
| 1F468 1F3FC 200D 1F430 200D 1F468 1F3FF | men with bunny ears: medium-light skin tone, dark skin tone | E17.0 |
| 1F468 1F3FD 200D 1F430 200D 1F468 1F3FB | men with bunny ears: medium skin tone, light skin tone | E17.0 |
| 1F468 1F3FD 200D 1F430 200D 1F468 1F3FC | men with bunny ears: medium skin tone, medium-light skin tone | E17.0 |
| 1F468 1F3FD 200D 1F430 200D 1F468 1F3FE | men with bunny ears: medium skin tone, medium-dark skin tone | E17.0 |
| 1F468 1F3FD 200D 1F430 200D 1F468 1F3FF | men with bunny ears: medium skin tone, dark skin tone | E17.0 |
| 1F468 1F3FE 200D 1F430 200D 1F468 1F3FB | men with bunny ears: medium-dark skin tone, light skin tone | E17.0 |
| 1F468 1F3FE 200D 1F430 200D 1F468 1F3FC | men with bunny ears: medium-dark skin tone, medium-light skin tone | E17.0 |
| 1F468 1F3FE 200D 1F430 200D 1F468 1F3FD | men with bunny ears: medium-dark skin tone, medium skin tone | E17.0 |
| 1F468 1F3FE 200D 1F430 200D 1F468 1F3FF | men with bunny ears: medium-dark skin tone, dark skin tone | E17.0 |
| 1F468 1F3FF 200D 1F430 200D 1F468 1F3FB | men with bunny ears: dark skin tone, light skin tone | E17.0 |
| 1F468 1F3FF 200D 1F430 200D 1F468 1F3FC | men with bunny ears: dark skin tone, medium-light skin tone | E17.0 |
| 1F468 1F3FF 200D 1F430 200D 1F468 1F3FD | men with bunny ears: dark skin tone, medium skin tone | E17.0 |
| 1F468 1F3FF 200D 1F430 200D 1F468 1F3FE | men with bunny ears: dark skin tone, medium-dark skin tone | E17.0 |
| 1F469 1F3FB 200D 1F430 200D 1F469 1F3FC | women with bunny ears: light skin tone, medium-light skin tone | E17.0 |
| 1F469 1F3FB 200D 1F430 200D 1F469 1F3FD | women with bunny ears: light skin tone, medium skin tone | E17.0 |
| 1F469 1F3FB 200D 1F430 200D 1F469 1F3FE | women with bunny ears: light skin tone, medium-dark skin tone | E17.0 |
| 1F469 1F3FB 200D 1F430 200D 1F469 1F3FF | women with bunny ears: light skin tone, dark skin tone | E17.0 |
| 1F469 1F3FC 200D 1F430 200D 1F469 1F3FB | women with bunny ears: medium-light skin tone, light skin tone | E17.0 |
| 1F469 1F3FC 200D 1F430 200D 1F469 1F3FD | women with bunny ears: medium-light skin tone, medium skin tone | E17.0 |
| 1F469 1F3FC 200D 1F430 200D 1F469 1F3FE | women with bunny ears: medium-light skin tone, medium-dark skin tone | E17.0 |
| 1F469 1F3FC 200D 1F430 200D 1F469 1F3FF | women with bunny ears: medium-light skin tone, dark skin tone | E17.0 |
| 1F469 1F3FD 200D 1F430 200D 1F469 1F3FB | women with bunny ears: medium skin tone, light skin tone | E17.0 |
| 1F469 1F3FD 200D 1F430 200D 1F469 1F3FC | women with bunny ears: medium skin tone, medium-light skin tone | E17.0 |
| 1F469 1F3FD 200D 1F430 200D 1F469 1F3FE | women with bunny ears: medium skin tone, medium-dark skin tone | E17.0 |
| 1F469 1F3FD 200D 1F430 200D 1F469 1F3FF | women with bunny ears: medium skin tone, dark skin tone | E17.0 |
| 1F469 1F3FE 200D 1F430 200D 1F469 1F3FB | women with bunny ears: medium-dark skin tone, light skin tone | E17.0 |
| 1F469 1F3FE 200D 1F430 200D 1F469 1F3FC | women with bunny ears: medium-dark skin tone, medium-light skin tone | E17.0 |
| 1F469 1F3FE 200D 1F430 200D 1F469 1F3FD | women with bunny ears: medium-dark skin tone, medium skin tone | E17.0 |
| 1F469 1F3FE 200D 1F430 200D 1F469 1F3FF | women with bunny ears: medium-dark skin tone, dark skin tone | E17.0 |
| 1F469 1F3FF 200D 1F430 200D 1F469 1F3FB | women with bunny ears: dark skin tone, light skin tone | E17.0 |
| 1F469 1F3FF 200D 1F430 200D 1F469 1F3FC | women with bunny ears: dark skin tone, medium-light skin tone | E17.0 |
| 1F469 1F3FF 200D 1F430 200D 1F469 1F3FD | women with bunny ears: dark skin tone, medium skin tone | E17.0 |
| 1F469 1F3FF 200D 1F430 200D 1F469 1F3FE | women with bunny ears: dark skin tone, medium-dark skin tone | E17.0 |
| 1F93C 1F3FB | people wrestling: light skin tone | E17.0 |
| 1F93C 1F3FC | people wrestling: medium-light skin tone | E17.0 |
| 1F93C 1F3FD | people wrestling: medium skin tone | E17.0 |
| 1F93C 1F3FE | people wrestling: medium-dark skin tone | E17.0 |
| 1F93C 1F3FF | people wrestling: dark skin tone | E17.0 |
| 1F93C 1F3FB 200D 2642 FE0F | men wrestling: light skin tone | E17.0 |
| 1F93C 1F3FC 200D 2642 FE0F | men wrestling: medium-light skin tone | E17.0 |
| 1F93C 1F3FD 200D 2642 FE0F | men wrestling: medium skin tone | E17.0 |
| 1F93C 1F3FE 200D 2642 FE0F | men wrestling: medium-dark skin tone | E17.0 |
| 1F93C 1F3FF 200D 2642 FE0F | men wrestling: dark skin tone | E17.0 |
| 1F93C 1F3FB 200D 2640 FE0F | women wrestling: light skin tone | E17.0 |
| 1F93C 1F3FC 200D 2640 FE0F | women wrestling: medium-light skin tone | E17.0 |
| 1F93C 1F3FD 200D 2640 FE0F | women wrestling: medium skin tone | E17.0 |
| 1F93C 1F3FE 200D 2640 FE0F | women wrestling: medium-dark skin tone | E17.0 |
| 1F93C 1F3FF 200D 2640 FE0F | women wrestling: dark skin tone | E17.0 |
| 1F9D1 1F3FB 200D 1FAEF 200D 1F9D1 1F3FC | people wrestling: light skin tone, medium-light skin tone | E17.0 |
| 1F9D1 1F3FB 200D 1FAEF 200D 1F9D1 1F3FD | people wrestling: light skin tone, medium skin tone | E17.0 |
| 1F9D1 1F3FB 200D 1FAEF 200D 1F9D1 1F3FE | people wrestling: light skin tone, medium-dark skin tone | E17.0 |
| 1F9D1 1F3FB 200D 1FAEF 200D 1F9D1 1F3FF | people wrestling: light skin tone, dark skin tone | E17.0 |
| 1F9D1 1F3FC 200D 1FAEF 200D 1F9D1 1F3FB | people wrestling: medium-light skin tone, light skin tone | E17.0 |
| 1F9D1 1F3FC 200D 1FAEF 200D 1F9D1 1F3FD | people wrestling: medium-light skin tone, medium skin tone | E17.0 |
| 1F9D1 1F3FC 200D 1FAEF 200D 1F9D1 1F3FE | people wrestling: medium-light skin tone, medium-dark skin tone | E17.0 |
| 1F9D1 1F3FC 200D 1FAEF 200D 1F9D1 1F3FF | people wrestling: medium-light skin tone, dark skin tone | E17.0 |
| 1F9D1 1F3FD 200D 1FAEF 200D 1F9D1 1F3FB | people wrestling: medium skin tone, light skin tone | E17.0 |
| 1F9D1 1F3FD 200D 1FAEF 200D 1F9D1 1F3FC | people wrestling: medium skin tone, medium-light skin tone | E17.0 |
| 1F9D1 1F3FD 200D 1FAEF 200D 1F9D1 1F3FE | people wrestling: medium skin tone, medium-dark skin tone | E17.0 |
| 1F9D1 1F3FD 200D 1FAEF 200D 1F9D1 1F3FF | people wrestling: medium skin tone, dark skin tone | E17.0 |
| 1F9D1 1F3FE 200D 1FAEF 200D 1F9D1 1F3FB | people wrestling: medium-dark skin tone, light skin tone | E17.0 |
| 1F9D1 1F3FE 200D 1FAEF 200D 1F9D1 1F3FC | people wrestling: medium-dark skin tone, medium-light skin tone | E17.0 |
| 1F9D1 1F3FE 200D 1FAEF 200D 1F9D1 1F3FD | people wrestling: medium-dark skin tone, medium skin tone | E17.0 |
| 1F9D1 1F3FE 200D 1FAEF 200D 1F9D1 1F3FF | people wrestling: medium-dark skin tone, dark skin tone | E17.0 |
| 1F9D1 1F3FF 200D 1FAEF 200D 1F9D1 1F3FB | people wrestling: dark skin tone, light skin tone | E17.0 |
| 1F9D1 1F3FF 200D 1FAEF 200D 1F9D1 1F3FC | people wrestling: dark skin tone, medium-light skin tone | E17.0 |
| 1F9D1 1F3FF 200D 1FAEF 200D 1F9D1 1F3FD | people wrestling: dark skin tone, medium skin tone | E17.0 |
| 1F9D1 1F3FF 200D 1FAEF 200D 1F9D1 1F3FE | people wrestling: dark skin tone, medium-dark skin tone | E17.0 |
| 1F468 1F3FB 200D 1FAEF 200D 1F468 1F3FC | men wrestling: light skin tone, medium-light skin tone | E17.0 |
| 1F468 1F3FB 200D 1FAEF 200D 1F468 1F3FD | men wrestling: light skin tone, medium skin tone | E17.0 |
| 1F468 1F3FB 200D 1FAEF 200D 1F468 1F3FE | men wrestling: light skin tone, medium-dark skin tone | E17.0 |
| 1F468 1F3FB 200D 1FAEF 200D 1F468 1F3FF | men wrestling: light skin tone, dark skin tone | E17.0 |
| 1F468 1F3FC 200D 1FAEF 200D 1F468 1F3FB | men wrestling: medium-light skin tone, light skin tone | E17.0 |
| 1F468 1F3FC 200D 1FAEF 200D 1F468 1F3FD | men wrestling: medium-light skin tone, medium skin tone | E17.0 |
| 1F468 1F3FC 200D 1FAEF 200D 1F468 1F3FE | men wrestling: medium-light skin tone, medium-dark skin tone | E17.0 |
| 1F468 1F3FC 200D 1FAEF 200D 1F468 1F3FF | men wrestling: medium-light skin tone, dark skin tone | E17.0 |
| 1F468 1F3FD 200D 1FAEF 200D 1F468 1F3FB | men wrestling: medium skin tone, light skin tone | E17.0 |
| 1F468 1F3FD 200D 1FAEF 200D 1F468 1F3FC | men wrestling: medium skin tone, medium-light skin tone | E17.0 |
| 1F468 1F3FD 200D 1FAEF 200D 1F468 1F3FE | men wrestling: medium skin tone, medium-dark skin tone | E17.0 |
| 1F468 1F3FD 200D 1FAEF 200D 1F468 1F3FF | men wrestling: medium skin tone, dark skin tone | E17.0 |
| 1F468 1F3FE 200D 1FAEF 200D 1F468 1F3FB | men wrestling: medium-dark skin tone, light skin tone | E17.0 |
| 1F468 1F3FE 200D 1FAEF 200D 1F468 1F3FC | men wrestling: medium-dark skin tone, medium-light skin tone | E17.0 |
| 1F468 1F3FE 200D 1FAEF 200D 1F468 1F3FD | men wrestling: medium-dark skin tone, medium skin tone | E17.0 |
| 1F468 1F3FE 200D 1FAEF 200D 1F468 1F3FF | men wrestling: medium-dark skin tone, dark skin tone | E17.0 |
| 1F468 1F3FF 200D 1FAEF 200D 1F468 1F3FB | men wrestling: dark skin tone, light skin tone | E17.0 |
| 1F468 1F3FF 200D 1FAEF 200D 1F468 1F3FC | men wrestling: dark skin tone, medium-light skin tone | E17.0 |
| 1F468 1F3FF 200D 1FAEF 200D 1F468 1F3FD | men wrestling: dark skin tone, medium skin tone | E17.0 |
| 1F468 1F3FF 200D 1FAEF 200D 1F468 1F3FE | men wrestling: dark skin tone, medium-dark skin tone | E17.0 |
| 1F469 1F3FB 200D 1FAEF 200D 1F469 1F3FC | women wrestling: light skin tone, medium-light skin tone | E17.0 |
| 1F469 1F3FB 200D 1FAEF 200D 1F469 1F3FD | women wrestling: light skin tone, medium skin tone | E17.0 |
| 1F469 1F3FB 200D 1FAEF 200D 1F469 1F3FE | women wrestling: light skin tone, medium-dark skin tone | E17.0 |
| 1F469 1F3FB 200D 1FAEF 200D 1F469 1F3FF | women wrestling: light skin tone, dark skin tone | E17.0 |
| 1F469 1F3FC 200D 1FAEF 200D 1F469 1F3FB | women wrestling: medium-light skin tone, light skin tone | E17.0 |
| 1F469 1F3FC 200D 1FAEF 200D 1F469 1F3FD | women wrestling: medium-light skin tone, medium skin tone | E17.0 |
| 1F469 1F3FC 200D 1FAEF 200D 1F469 1F3FE | women wrestling: medium-light skin tone, medium-dark skin tone | E17.0 |
| 1F469 1F3FC 200D 1FAEF 200D 1F469 1F3FF | women wrestling: medium-light skin tone, dark skin tone | E17.0 |
| 1F469 1F3FD 200D 1FAEF 200D 1F469 1F3FB | women wrestling: medium skin tone, light skin tone | E17.0 |
| 1F469 1F3FD 200D 1FAEF 200D 1F469 1F3FC | women wrestling: medium skin tone, medium-light skin tone | E17.0 |
| 1F469 1F3FD 200D 1FAEF 200D 1F469 1F3FE | women wrestling: medium skin tone, medium-dark skin tone | E17.0 |
| 1F469 1F3FD 200D 1FAEF 200D 1F469 1F3FF | women wrestling: medium skin tone, dark skin tone | E17.0 |
| 1F469 1F3FE 200D 1FAEF 200D 1F469 1F3FB | women wrestling: medium-dark skin tone, light skin tone | E17.0 |
| 1F469 1F3FE 200D 1FAEF 200D 1F469 1F3FC | women wrestling: medium-dark skin tone, medium-light skin tone | E17.0 |
| 1F469 1F3FE 200D 1FAEF 200D 1F469 1F3FD | women wrestling: medium-dark skin tone, medium skin tone | E17.0 |
| 1F469 1F3FE 200D 1FAEF 200D 1F469 1F3FF | women wrestling: medium-dark skin tone, dark skin tone | E17.0 |
| 1F469 1F3FF 200D 1FAEF 200D 1F469 1F3FB | women wrestling: dark skin tone, light skin tone | E17.0 |
| 1F469 1F3FF 200D 1FAEF 200D 1F469 1F3FC | women wrestling: dark skin tone, medium-light skin tone | E17.0 |
| 1F469 1F3FF 200D 1FAEF 200D 1F469 1F3FD | women wrestling: dark skin tone, medium skin tone | E17.0 |
| 1F469 1F3FF 200D 1FAEF 200D 1F469 1F3FE | women wrestling: dark skin tone, medium-dark skin tone | E17.0 |

## Sources and limitations

- Unicode Emoji 18.0 test data: https://www.unicode.org/Public/18.0.0/emoji/emoji-test.txt
- Unicode additions: https://unicode.org/emoji/charts-18.0/emoji-released.html and https://unicode.org/emoji/charts-17.0/emoji-released.html
- Unicode 18 release and new currency code points: https://blog.unicode.org/2026/09/announcing-unicode-standard-version-180.html
- Alchemical symbols: https://unicode.org/Public/18.0.0/charts/nameslist/1cec0/
- Noto Emoji releases: https://github.com/googlefonts/noto-emoji/releases
- Unifont downloads and licensing: https://unifoundry.com/unifont/index.html

The new font files were not present in the ZIP and could not be fetched through the local shell's network restrictions. Their official release information was verified online; actual browser rendering and clipboard operation need Live Server testing once the files are installed. No project file was edited.

