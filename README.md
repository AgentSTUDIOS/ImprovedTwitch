# ImprovedTwitch

A Tampermonkey userscript for a cleaner Twitch chat. It checks new chat messages in your browser and hides messages that match your selected spam and filtering rules. Filtering is local to your browser: it does not delete messages on Twitch or punish their authors.

## Demo

The looping GIF compares the same sample chat before and after filtering. It is an illustrative UI demo, not a recording of a live Twitch chat.

![ImprovedTwitch — before and after chat filtering](assets/improvedtwitch-demo.gif)

## Features

- **Repeated messages:** tracks exact and similar messages within a configurable time window. When the repeat limit is exceeded, repeated messages are hidden while the first matching message remains visible.
- **Similarity threshold:** configure how similar messages must be to count as repeats.
- **Character flood filter:** hides a message if any five-character window contains fewer than three unique characters.
- **Self-repeat filter:** detects repeated fragments or words within a single message.
- **Anti-Caps:** uppercases the first English or Russian letter and lowercases subsequent English/Russian letters. Emotes, links, and `@mentions` are skipped during formatting.
- **Emote-only modes:** filter emote-only messages as spam, hide all of them, let them bypass spam checks, or show only emote-only messages. Supports Twitch, 7TV, BTTV, FFZ, and Unicode emoji elements.
- **Language alphabet filters:** blacklist or allow letters from 13 alphabets: English, Russian, Ukrainian, German, Spanish, French, Polish, Turkish, Portuguese, Arabic, Chinese, Japanese, and Korean. Emotes are ignored.
- **User lists:** blacklist always hides listed users; a non-empty whitelist shows only listed users; graylist exempts listed users from filtering.
- **Optional link and mention filters:** hide messages containing URLs and/or `@mentions`.
- **In-chat controls:** enable or disable filtering, see a hidden-message counter, restore hidden messages, reset defaults, and switch the UI between English and Russian.

> Language filters check characters and alphabets; they do not determine a message's language by meaning. For example, blacklisting English may hide any message containing Latin letters.

## Installation

### Manual installation with Tampermonkey

1. Install the **Tampermonkey** browser extension.
2. Open its dashboard and choose **Create a new script…**.
3. Delete the template text and paste the complete ImprovedTwitch userscript source.
4. Save the script (`Ctrl+S` / `Cmd+S`).
5. Open or refresh a Twitch channel page at `https://www.twitch.tv/`.
6. Click the shield button beside the chat input to open the settings.

The userscript targets `https://www.twitch.tv/*` and uses `@grant none` (no special userscript-manager permissions are required).

### One-click installation from GitHub

For one-click installation, add the userscript source to this repository as `ImprovedTwitch.user.js`. Then, with Tampermonkey installed, open that file's **Raw** view and confirm the installation. Until the source file is published, use the manual method above with the complete userscript source.

## Using the settings

1. Click the shield next to the Twitch chat input.
2. Use the master switch at the top of the menu to turn the filter on or off.
3. Toggle the rules you want and adjust their numeric thresholds.
4. Expand the language or user-list sections to select alphabets or enter usernames.
5. Click **Restore hidden** to show messages hidden during the current session and clear the repeat history.
6. Click **Reset** to restore default settings.

Settings are stored in browser `localStorage`, with a cookie fallback. The **EN / RU** button changes the interface language.

## Default settings

| Setting | Default |
|---|---:|
| Filter enabled | Yes |
| Anti-Caps + Capitalize | On |
| Character-flood filter | On |
| Self-repeat filter | On |
| Maximum chat repeats | 3 |
| Chat memory window | 60 seconds |
| Similarity threshold | 80% |
| Maximum internal repeats | 2 |
| Emote-only mode | Filter spam |
| Hide links / `@mentions` | Off |
| Language and user lists | Empty |

When the repeat limit is exceeded within the memory window, repeated messages are hidden and the first occurrence stays visible. The internal-repeat limit applies to repetitions inside a single message.

## Privacy and limitations

- The script inspects chat elements on the current page and stores settings locally in the browser.
- The supplied source contains no code that sends chat data to an external server.
- Hiding is cosmetic and local to your browser. Other viewers still see the messages; users are not blocked, timed out, or banned.
- Twitch may change its page structure. If the button or filters stop working, the userscript's DOM selectors may need an update.
- Emote detection depends on how Twitch or an installed extension (7TV / BTTV / FFZ) represents emotes in the page.
- Language filtering is alphabet-based, not full language recognition.

## Attribution

This project is based on the supplied userscript titled **“Twitch Smart Anti-Spam & Anti-Caps”**, version **12.0**, and is presented here under the project name **ImprovedTwitch**. The supplied header did not include an original author name or upstream URL. If you know the original author's name or source link, add it here before publishing so the credit can be made specific.

## License

This repository is distributed under the MIT License; see [`LICENSE`](LICENSE). The license notice identifies the project contributors as the copyright holder. Before publishing the userscript source, make sure you have the right to distribute it under MIT; if it came from another author, check that author's license and preserve any required attribution.

## Repository contents

```text
ImprovedTwitch/
├── README.md
├── LICENSE
└── assets/
    └── improvedtwitch-demo.gif
```
