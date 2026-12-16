// ==UserScript==
// @name         ImprovedTwitch
// @namespace    http://tampermonkey.net/
// @version      1.1
// @description  Smart spam, repetition, flood, caps, emote-only & language filter for Twitch chat (with 7TV support & EN/RU UI)
// @match        https://www.twitch.tv/*
// @grant        none
// ==/UserScript==

(function() {
    // === CLEANUP PREVIOUS INSTANCE ===
    if (window.__twAntiSpamCleanup) window.__twAntiSpamCleanup();

    // Permanent storage key + legacy keys for automatic migration
    const STORAGE_KEY = 'tw_antispam_settings';
    const LEGACY_KEYS = ['tw_antispam_config_v10', 'tw_antispam_config_v9', 'tw_antispam_config_v8', 'tw_antispam_config'];

    // === LANGUAGE ALPHABET DEFINITIONS (13 LANGUAGES) ===
    const LANGUAGES = {
        en: {
            nameEn: 'English', nameRu: 'Английский',
            alphabet: /^[a-z]$/i,
            detect: /[a-z]/i
        },
        ru: {
            nameEn: 'Russian', nameRu: 'Русский',
            alphabet: /^[а-яё]$/i,
            detect: /[а-яё]/i,
            detectUnique: /[ыъэё]/i
        },
        uk: {
            nameEn: 'Ukrainian', nameRu: 'Украинский',
            alphabet: /^[а-щьюяіїєґ]$/i,
            detect: /[іїєґ]/i
        },
        de: {
            nameEn: 'German', nameRu: 'Немецкий',
            alphabet: /^[a-zäöüß]$/i,
            detect: /[äöüß]/i
        },
        es: {
            nameEn: 'Spanish', nameRu: 'Испанский',
            alphabet: /^[a-záéíóúüñ]$/i,
            detect: /[ñáéíóúü¡¿]/i
        },
        fr: {
            nameEn: 'French', nameRu: 'Французский',
            alphabet: /^[a-zàâæçéèêëîïôœùûüÿ]$/i,
            detect: /[àâæçéèêëîïôœùûüÿ]/i
        },
        pl: {
            nameEn: 'Polish', nameRu: 'Польский',
            alphabet: /^[a-ząćęłńóśźż]$/i,
            detect: /[ąćęłńóśźż]/i
        },
        tr: {
            nameEn: 'Turkish', nameRu: 'Турецкий',
            alphabet: /^[a-zçğıöşüi̇]$/i,
            detect: /[çğıöşü]/i
        },
        pt: {
            nameEn: 'Portuguese', nameRu: 'Португальский',
            alphabet: /^[a-záâãàçéêíóôõú]$/i,
            detect: /[ãõáâàçéêíóôú]/i
        },
        ar: {
            nameEn: 'Arabic', nameRu: 'Арабский',
            alphabet: /^[\u0600-\u06FF]$/,
            detect: /[\u0600-\u06FF]/
        },
        zh: {
            nameEn: 'Chinese', nameRu: 'Китайский',
            alphabet: /^[\u4E00-\u9FFF]$/,
            detect: /[\u4E00-\u9FFF]/
        },
        ja: {
            nameEn: 'Japanese', nameRu: 'Японский',
            alphabet: /^[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FFF]$/,
            detect: /[\u3040-\u309F\u30A0-\u30FF]/
        },
        ko: {
            nameEn: 'Korean', nameRu: 'Корейский',
            alphabet: /^[\uAC00-\uD7AF\u1100-\u11FF\u3130-\u318F]$/,
            detect: /[\uAC00-\uD7AF\u1100-\u11FF\u3130-\u318F]/
        }
    };

    // === DEFAULT CONFIGURATION (English by default) ===
    const DEFAULT_CONFIG = {
        lang: 'en',                 // Default UI language: 'en' (can be switched to 'ru')
        enabled: true,              // Master switch On/Off
        antiCaps: true,             // Fix letter casing: capitalize first letter, lowercase rest
        blockLowVariety: true,      // Block messages with < 3 unique chars per 5-char window
        blockSelfRepeat: true,      // Block internal self-repetitions inside a message
        logToConsole: true,         // Log hidden messages to DevTools console
        showMessageRate: false,     // 10-second chat rate, independent of filtering
        ignoreLinks: false,         // Hide messages containing URLs
        ignoreMentions: false,      // Hide messages containing @mentions
        emoteOnlyMode: 'off',       // Emote-only messages mode: 'off' | 'hide' | 'ignore' | 'only'
        maxRepeats: 3,              // Max allowed repeats in chat (blocks on 4th)
        timeWindowSec: 60,          // Chat memory time window in seconds
        similarityPercent: 80,      // Message similarity threshold in percent
        maxInternalRepeats: 2,      // Max repeats inside a single message (blocks on 3rd)
        maxSameEmoji: 5,             // Hide at this count; 0 disables the check
        textBlacklist: '',          // One banned text fragment per line
        blacklist: '',              // Users to always hide (newline/comma separated)
        whitelist: '',              // Users to always show (only these if non-empty)
        graylist: '',               // Users exempt from ALL filtering
        langBlacklist: [],          // Array of blacklisted language codes
        langWhitelist: []           // Array of whitelisted language codes
    };

    // === I18N DICTIONARY (EN / RU) ===
    const I18N = {
        en: {
            title: '🛡️ ImprovedTwitch v1.1',
            saved: '✓ Saved',
            antiCaps: 'Anti-Caps + Capitalize',
            lowVar: 'Character flood',
            selfRep: 'Self-repeats in message',
            logConsole: 'Log to F12 console',
            messageRate: 'Messages/sec (10 sec)',
            rateUnit: 'msg/s',
            rateTitle: 'Average messages per second over the last 10 seconds; hidden messages excluded while filtering is enabled',
            ignoreLinks: 'Ignore messages with links',
            ignoreMentions: 'Ignore @mentions',
            emoteModeLabel: 'Emote-only (7TV):',
            emoteModeOff: 'Filter spam',
            emoteModeHide: 'Hide all',
            emoteModeIgnore: 'Don\'t filter',
            emoteModeOnly: 'Show ONLY them',
            maxRepChat: 'Max chat repeats:',
            maxRepIn: 'Max internal repeats:',
            maxSameEmoji: 'Same emoji limit (0 = off):',
            simThresh: 'Similarity threshold (%):',
            chatMem: 'Chat memory (sec):',
            textBlacklist: 'Text Blacklist',
            textBlacklistHint: 'One word or phrase per line. Matches anywhere, ignoring case.',
            textBlacklistPlaceholder: 'word or phrase\nanother phrase',
            blacklist: 'User Blacklist',
            whitelist: 'User Whitelist (only them)',
            graylist: 'User Graylist (no filters)',
            blacklistHint: 'One username per line. Their messages are always hidden.',
            whitelistHint: 'One username per line. If not empty — only their messages are shown.',
            graylistHint: 'One username per line. All filtering is disabled for them.',
            langBlacklist: 'Language Blacklist',
            langWhitelist: 'Language Whitelist (alphabet)',
            langBlacklistHint: 'Hide messages containing characters from selected languages. Emotes are ignored.',
            langWhitelistHint: 'If any selected — allow ONLY letters from these alphabets. Emotes are ignored.',
            listPlaceholder: 'username1\nusername2\nusername3',
            btnRestore: 'Restore hidden',
            btnRestoreTitle: 'Show all messages hidden during this session',
            btnReset: 'Reset',
            btnResetTitle: 'Restore default settings',
            infoTitle: 'Instructions & Feature Guide',
            tooltipOn: (n) => `Anti-Spam enabled (Hidden: ${n})`,
            tooltipOff: 'Anti-Spam disabled',
            anon: 'Anonymous',
            hiddenTag: 'Hidden',
            reasonExact: 'Exact',
            reasonInside: (n) => `Inside x${n}`,
            reasonSim: (p) => `Similarity ${p}%`,
            reasonFlood: (c) => `Flood: "${c}"`,
            reasonSelfRep: (u, n) => `Self-repeat: "${u}" x${n}`,
            reasonEmojiRepeat: (emoji, n) => `Repeated emoji: "${emoji}" x${n}`,
            reasonBlacklist: 'User blacklist',
            reasonTextBlacklist: (text) => `Text blacklist: "${text}"`,
            reasonWhitelist: 'Not in user whitelist',
            reasonLink: 'Contains link',
            reasonMention: 'Contains @mention',
            reasonEmoteHide: 'Emote-only message',
            reasonEmoteOnly: 'Not emote-only',
            reasonLangBlack: (l, c) => `Lang blacklist (${l}: "${c}")`,
            reasonLangWhite: (c) => `Letter not in allowed alphabets ("${c}")`,
            initLog: '🛡️ ImprovedTwitch v1.1 activated!'
        },
        ru: {
            title: '🛡️ ImprovedTwitch v1.1',
            saved: '✓ Сохранено',
            antiCaps: 'Анти-Капс + Заглавная',
            lowVar: 'Флуд буквами',
            selfRep: 'Самоповторы в сообщении',
            logConsole: 'Логировать в консоль F12',
            messageRate: 'Сообщений/сек (10 сек)',
            rateUnit: 'сообщ/с',
            rateTitle: 'Среднее число сообщений в секунду за последние 10 секунд; скрытые не учитываются при включённом фильтре',
            ignoreLinks: 'Игнорировать ссылки',
            ignoreMentions: 'Игнорировать упоминания @',
            emoteModeLabel: 'Только смайлы (7TV):',
            emoteModeOff: 'Фильтр спама',
            emoteModeHide: 'Скрывать все',
            emoteModeIgnore: 'Не фильтровать',
            emoteModeOnly: 'Только они',
            maxRepChat: 'Макс. повторов в чате:',
            maxRepIn: 'Макс. повторов внутри:',
            maxSameEmoji: 'Одинаковые эмодзи (0 = выкл):',
            simThresh: 'Порог схожести (%):',
            chatMem: 'Память чата (сек):',
            textBlacklist: 'Чёрный список текста',
            textBlacklistHint: 'Одно слово или фраза на строку. Совпадение в любой части сообщения, без учёта регистра.',
            textBlacklistPlaceholder: 'слово или фраза\nдругая фраза',
            blacklist: 'Чёрный список юзеров',
            whitelist: 'Белый список юзеров',
            graylist: 'Серый список (без фильтров)',
            blacklistHint: 'По одному никнейму на строку. Их сообщения всегда скрыты.',
            whitelistHint: 'По одному никнейму на строку. Если не пуст — видно только их.',
            graylistHint: 'По одному никнейму на строку. Для них отключена вся фильтрация.',
            langBlacklist: 'Чёрный список языков',
            langWhitelist: 'Белый список языков (алфавит)',
            langBlacklistHint: 'Скрывает сообщения с буквами выбранных языков. Не мешает смайлам.',
            langWhitelistHint: 'Если выбраны — разрешает ТОЛЬКО буквы из алфавитов этих языков. Не мешает смайлам.',
            listPlaceholder: 'username1\nusername2\nusername3',
            btnRestore: 'Показать скрытые',
            btnRestoreTitle: 'Показать все скрытые за этот стрим',
            btnReset: 'Сброс',
            btnResetTitle: 'Вернуть стандартные настройки',
            infoTitle: 'Инструкция и описание функций',
            tooltipOn: (n) => `Анти-Спам включен (Скрыто: ${n})`,
            tooltipOff: 'Анти-Спам выключен',
            anon: 'Аноним',
            hiddenTag: 'Скрыто',
            reasonExact: 'Точное',
            reasonInside: (n) => `Внутри x${n}`,
            reasonSim: (p) => `Схожесть ${p}%`,
            reasonFlood: (c) => `Флуд: "${c}"`,
            reasonSelfRep: (u, n) => `Самоповтор: "${u}" x${n}`,
            reasonEmojiRepeat: (emoji, n) => `Повтор эмодзи: "${emoji}" x${n}`,
            reasonBlacklist: 'Чёрный список юзеров',
            reasonTextBlacklist: (text) => `Чёрный список текста: "${text}"`,
            reasonWhitelist: 'Не в белом списке юзеров',
            reasonLink: 'Содержит ссылку',
            reasonMention: 'Содержит @упоминание',
            reasonEmoteHide: 'Только смайлы',
            reasonEmoteOnly: 'Содержит текст (режим смайлов)',
            reasonLangBlack: (l, c) => `Чёрный список языков (${l}: "${c}")`,
            reasonLangWhite: (c) => `Буквы нет в разрешённых алфавитах ("${c}")`,
            initLog: '🛡️ ImprovedTwitch v1.1 активирован!'
        }
    };

    // Helper to get active translation dictionary
    function t() { return I18N[config.lang] || I18N.en; }

    // === RELIABLE CONFIGURATION PERSISTENCE ===

    function loadConfig() {
        let loaded = null;
        const keysToTry = [STORAGE_KEY, ...LEGACY_KEYS];
        for (const k of keysToTry) {
            try {
                const raw = window.localStorage.getItem(k);
                if (raw) {
                    const parsed = JSON.parse(raw);
                    if (parsed && typeof parsed === 'object') { loaded = parsed; break; }
                }
            } catch (e) {}
        }
        if (!loaded) {
            for (const k of keysToTry) {
                try {
                    const match = document.cookie.match(new RegExp('(?:^|; )' + k + '=([^;]*)'));
                    if (match) {
                        const parsed = JSON.parse(decodeURIComponent(match[1]));
                        if (parsed && typeof parsed === 'object') { loaded = parsed; break; }
                    }
                } catch (e) {}
            }
        }
        const finalConfig = { ...DEFAULT_CONFIG, ...(loaded || {}) };
        if (!Array.isArray(finalConfig.langBlacklist)) finalConfig.langBlacklist = [];
        if (!Array.isArray(finalConfig.langWhitelist)) finalConfig.langWhitelist = [];
        try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(finalConfig)); } catch (e) {}
        return finalConfig;
    }

    let config = loadConfig();
    let saveIndicatorTimeout = null;

    // Save config to localStorage and fallback Cookie
    function saveConfig(syncFromDOM = false) {
        const menu = document.getElementById('tw-antispam-menu');
        if (syncFromDOM && menu) {
            const getNum = (id, def, min, max) => {
                const el = menu.querySelector(id);
                if (!el) return def;
                const v = parseInt(el.value, 10);
                return isNaN(v) ? def : Math.max(min, Math.min(max, v));
            };
            config.enabled = menu.querySelector('#twas-enabled')?.checked ?? config.enabled;
            config.antiCaps = menu.querySelector('#twas-anticaps')?.checked ?? config.antiCaps;
            config.blockLowVariety = menu.querySelector('#twas-lowvar')?.checked ?? config.blockLowVariety;
            config.blockSelfRepeat = menu.querySelector('#twas-selfrep')?.checked ?? config.blockSelfRepeat;
            config.logToConsole = menu.querySelector('#twas-log')?.checked ?? config.logToConsole;
            config.showMessageRate = menu.querySelector('#twas-rate')?.checked ?? config.showMessageRate;
            config.ignoreLinks = menu.querySelector('#twas-links')?.checked ?? config.ignoreLinks;
            config.ignoreMentions = menu.querySelector('#twas-mentions')?.checked ?? config.ignoreMentions;
            config.emoteOnlyMode = menu.querySelector('#twas-emote-mode')?.value ?? config.emoteOnlyMode;
            config.maxRepeats = getNum('#twas-maxrep', config.maxRepeats, 1, 20);
            config.maxInternalRepeats = getNum('#twas-intrep', config.maxInternalRepeats, 1, 10);
            config.maxSameEmoji = getNum('#twas-emoji-limit', config.maxSameEmoji, 0, 100);
            config.similarityPercent = getNum('#twas-sim', config.similarityPercent, 50, 100);
            config.timeWindowSec = getNum('#twas-time', config.timeWindowSec, 10, 600);
            config.textBlacklist = menu.querySelector('#twas-text-blacklist')?.value ?? config.textBlacklist;
            config.blacklist = menu.querySelector('#twas-blacklist')?.value ?? config.blacklist;
            config.whitelist = menu.querySelector('#twas-whitelist')?.value ?? config.whitelist;
            config.graylist = menu.querySelector('#twas-graylist')?.value ?? config.graylist;
        }

        const json = JSON.stringify(config);
        try { window.localStorage.setItem(STORAGE_KEY, json); } catch (e) {}
        try {
            document.cookie = `${STORAGE_KEY}=${encodeURIComponent(json)}; path=/; max-age=31536000; SameSite=Lax`;
        } catch (e) {}

        const indicator = document.getElementById('twas-save-status');
        if (indicator) {
            indicator.classList.add('visible');
            clearTimeout(saveIndicatorTimeout);
            saveIndicatorTimeout = setTimeout(() => indicator.classList.remove('visible'), 1200);
        }
    }

    function handleBeforeUnload() { saveConfig(true); }
    window.addEventListener('beforeunload', handleBeforeUnload);

    // === STATE ===
    const messageCache = new Map();
    const hiddenElements = new Set();
    let hiddenCount = 0;
    let currentChatContainer = null;
    let rateTimes = [];
    const rateSeen = new WeakSet();
    let ratePath = location.pathname;

    function updateMessageRate() {
        const now = Date.now();
        let expired = 0;
        while (expired < rateTimes.length && rateTimes[expired].time <= now - 10000) expired++;
        if (expired) rateTimes.splice(0, expired);
        const el = document.getElementById('tw-antispam-rate');
        if (!el) return;
        el.style.display = config.showMessageRate ? 'inline-block' : 'none';
        if (config.showMessageRate) {
            // Keep each event for the whole window, but exclude messages hidden
            // by the filter, including ones hidden retroactively as repeats.
            const count = rateTimes.reduce((sum, event) =>
                sum + (config.enabled && hiddenElements.has(event.element) ? 0 : 1), 0);
            el.textContent = `${(count / 10).toFixed(1)} ${t().rateUnit}`;
            el.title = t().rateTitle;
        }
    }
    let chatObserver = null;

    function parseList(str) {
        return new Set(String(str || '').split(/[\n,;\s]+/).map(s => s.trim().toLowerCase()).filter(Boolean));
    }
    function parseTextBlacklist(value) {
        return String(value || '').split(/\r?\n/)
            .map(text => text.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase())
            .filter(Boolean);
    }
    let parsedTextBlacklist = parseTextBlacklist(config.textBlacklist);
    let parsedBlacklist = parseList(config.blacklist);
    let parsedWhitelist = parseList(config.whitelist);
    let parsedGraylist = parseList(config.graylist);

    const URL_REGEX = /(https?:\/\/|www\.|[a-z0-9-]+\.(com|net|org|tv|gg|io|ru|co|me|xyz|info|biz|online|site|fun|dev|app)\b)/i;
    const MENTION_REGEX = /@[a-zA-Z0-9_]{2,}/;

    // DOM selectors for UI elements to strip during text analysis
    const UI_SELECTORS = [
        '.chat-line__timestamp', '.chat-line__username-container',
        '.chat-author__display-name', '.chat-line__message--badges',
        '.chat-badge', '.seventv-chat-user', '.seventv-chat-message-timestamp',
        '[data-test-selector="chat-message-separator"]'
    ].join(', ');

    // DOM selectors for all emote elements (Twitch, 7TV, BTTV, FFZ)
    const EMOTE_SELECTORS = [
        'img', 'svg',
        '.chat-line__message--emote-button', '.chat-image',
        '.seventv-chat-emote', '.seventv-emote-box', '[data-emote-name]',
        '[data-a-target="emote-name"]', '.bttv-emote', '.ffz--inline', '.ffz-emote'
    ].join(', ');

    // DOM selectors for all emote containers, links, tooltips, and @mentions
    const EMOTE_AND_SPECIAL_SELECTORS = [
        UI_SELECTORS, EMOTE_SELECTORS, 'a',
        '.chat-line__message-mention', '.seventv-chat-message-mention',
        '[data-a-target="chat-message-mention"]', '[role="tooltip"]'
    ].join(', ');

    // === CORE FILTERING & FORMATTING ===

    function getUsername(node) {
        const el = node.querySelector('.chat-author__display-name, .seventv-chat-user-username, .chatter-name');
        return el ? el.textContent.trim() : t().anon;
    }

    // Capitalize first letter (EN/RU) and lowercase the rest, ignoring emotes and @mentions
    function formatMessageText(msgElement) {
        let firstLetterFound = false;
        const walker = document.createTreeWalker(msgElement, NodeFilter.SHOW_TEXT, {
            acceptNode: (n) => (n.parentElement?.closest(EMOTE_AND_SPECIAL_SELECTORS)) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT
        });
        let node;
        while ((node = walker.nextNode())) {
            const orig = node.nodeValue;
            if (/[a-zA-Zа-яёА-ЯЁ]/.test(orig)) {
                const fixed = orig.replace(/(@[\wа-яёА-ЯЁ_]+)|([a-zA-Zа-яёА-ЯЁ])/g, (m, mention, letter) => {
                    if (mention) return mention;
                    if (!firstLetterFound) { firstLetterFound = true; return letter.toUpperCase(); }
                    return letter.toLowerCase();
                });
                if (fixed !== orig) node.nodeValue = fixed;
            }
        }
    }

    // Extract normalized signature, pure text (without emotes), and whether message is 100% emotes
    function extractMessageData(node) {
        const clone = node.cloneNode(true);
        clone.querySelectorAll(UI_SELECTORS).forEach(el => el.remove());

        // Check if message has any Twitch/7TV/BTTV/FFZ emote elements or Unicode emojis
        // Unicode emoji in text and in emoji images; ordinary Twitch/7TV emote names are ignored.
        const emojiText = clone.textContent + ' ' + Array.from(clone.querySelectorAll('img'))
            .map(img => img.getAttribute('alt') || '').join(' ');
        const hasEmoteNodes = clone.querySelector(EMOTE_SELECTORS) !== null;
        const hasUnicodeEmoji = /\p{Extended_Pictographic}/u.test(clone.textContent);
        const hasAnyEmote = hasEmoteNodes || hasUnicodeEmoji;

        // Strip all emotes, tooltips, links, and @mentions to inspect human-typed text
        const textOnly = clone.cloneNode(true);
        textOnly.querySelectorAll(EMOTE_AND_SPECIAL_SELECTORS).forEach(el => el.remove());
        const rawWithoutEmotes = textOnly.textContent.replace(/^:\s*/, '');

        // Preserve word boundaries while excluding links and mentions.
        const textForLetterRepeat = rawWithoutEmotes
            .replace(new RegExp(URL_REGEX.source, 'gi'), ' ')
            .replace(/@[\wа-яёА-ЯЁ]+/g, ' ')
            .normalize('NFC');

        // Check if nothing remains after removing emotes, Unicode emojis, and whitespace
        const textLeftover = rawWithoutEmotes.replace(/[\p{Extended_Pictographic}\u200d\ufe0f\s]/gu, '');
        const isEmoteOnly = hasAnyEmote && textLeftover.length === 0;

        const pureText = rawWithoutEmotes
            .replace(URL_REGEX, '')
            .replace(/@[\wа-яёА-ЯЁ_]+/g, '')
            .replace(/\s+/g, '')
            .toLowerCase();

        // Replace emote images with their alt/title names for spam signature comparison
        clone.querySelectorAll('img').forEach(img => {
            const name = img.getAttribute('alt') || img.getAttribute('title') || 'emote';
            img.replaceWith(document.createTextNode(` ${name} `));
        });
        const signature = clone.textContent.replace(/^:\s*/, '').replace(/\s+/g, ' ').trim().toLowerCase();

        return { signature, pureText, isEmoteOnly, textForLetterRepeat, emojiText };
    }

    // Check message letters against Language Blacklist and Language Whitelist
    function checkLanguageFilters(pureText) {
        const hasBlack = config.langBlacklist && config.langBlacklist.length > 0;
        const hasWhite = config.langWhitelist && config.langWhitelist.length > 0;
        if (!hasBlack && !hasWhite) return null;

        // Extract only Unicode letters (ignores numbers, punctuation, emojis, and stripped emotes)
        const letters = pureText.match(/\p{L}/gu);
        if (!letters || letters.length === 0) return null;

        // 1. Check Language Blacklist
        if (hasBlack) {
            const ukWhitelisted = config.langWhitelist?.includes('uk');
            for (const code of config.langBlacklist) {
                const langDef = LANGUAGES[code];
                if (!langDef) continue;
                const detector = (code === 'ru' && ukWhitelisted && langDef.detectUnique) ? langDef.detectUnique : langDef.detect;
                for (const ch of letters) {
                    if (detector.test(ch)) {
                        const langName = config.lang === 'ru' ? langDef.nameRu : langDef.nameEn;
                        return t().reasonLangBlack(langName, ch);
                    }
                }
            }
        }

        // 2. Check Language Whitelist (every letter must belong to at least one whitelisted alphabet)
        if (hasWhite) {
            const activeAlphabets = config.langWhitelist.map(code => LANGUAGES[code]?.alphabet).filter(Boolean);
            if (activeAlphabets.length > 0) {
                for (const ch of letters) {
                    const isAllowed = activeAlphabets.some(regex => regex.test(ch));
                    if (!isAllowed) {
                        return t().reasonLangWhite(ch);
                    }
                }
            }
        }

        return null;
    }

    // Count Unicode emoji graphemes across the entire message, not just consecutive ones.
    function findRepeatedEmoji(text, limit) {
        if (!Number.isFinite(limit) || limit <= 0) return null;
        const emojiPattern = /\p{Regional_Indicator}{2}|[#*0-9]\uFE0F?\u20E3|\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?)*/gu;
        const emojis = text.match(emojiPattern) || [];
        const counts = new Map();
        for (const emoji of emojis) {
            const key = emoji.replace(/\uFE0F/g, '');
            const count = (counts.get(key) || 0) + 1;
            if (count >= limit) return { emoji, count };
            counts.set(key, count);
        }
        return null;
    }

    // Detect long low-variety letter floods, including imperfect repetitions.
    function findLowVarietyChunk(text) {
        const words = text.normalize('NFC').toLowerCase().match(/\p{L}+/gu) || [];
        const windowSize = 13;
        for (const word of words) {
            const chars = Array.from(word);
            // Long Cyrillic keyboard mashes can use many different characters,
            // so low character variety alone is insufficient. Require several
            // unusual letter pairs including at least one repeated pair.
            if (chars.length >= windowSize && /^[а-яё]+$/u.test(word)) {
                const unusual = new Map();
                for (let i = 0; i < chars.length - 1; i++) {
                    const pair = chars[i] + chars[i + 1];
                    if (/^(?:щз|зщ|шщ|щш|щщ|зз|вщ|щв|шз|зш)$/u.test(pair)) {
                        unusual.set(pair, (unusual.get(pair) || 0) + 1);
                    }
                }
                const total = [...unusual.values()].reduce((sum, count) => sum + count, 0);
                if (total >= 3 && [...unusual.values()].some(count => count >= 2)) {
                    return chars.slice(0, 30).join('');
                }
            }
            // English keyboard mash: repeated unlikely pairs or a long run
            // along a keyboard row. Restrict this to long single words.
            if (chars.length >= windowSize && /^[a-z]+$/u.test(word)) {
                const unusual = new Map();
                for (let i = 0; i < word.length - 1; i++) {
                    const pair = word.slice(i, i + 2);
                    if (/^(?:qz|zq|qx|xq|qj|jq|qk|kq|qv|vq|qg|gq|qf|fq|wq|qw|zx|xj|jx|jj|vv)$/u.test(pair)) {
                        unusual.set(pair, (unusual.get(pair) || 0) + 1);
                    }
                }
                const total = [...unusual.values()].reduce((sum, count) => sum + count, 0);
                const repeatedRarePair = total >= 3 && [...unusual.values()].some(count => count >= 2);
                const rows = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
                let keyboardRun = false;
                for (let i = 0; i <= word.length - 7 && !keyboardRun; i++) {
                    const part = word.slice(i, i + 7);
                    keyboardRun = rows.some(row => row.includes(part) || [...row].reverse().join('').includes(part));
                }
                if (repeatedRarePair || keyboardRun) return word.slice(0, 30);
            }
            if (chars.length < windowSize) continue;
            for (let start = 0; start <= chars.length - windowSize; start++) {
                const chunk = chars.slice(start, start + windowSize);
                const counts = new Map();
                const pairs = new Map();
                for (let i = 0; i < chunk.length; i++) {
                    counts.set(chunk[i], (counts.get(chunk[i]) || 0) + 1);
                    if (i > 0) {
                        const pair = chunk[i - 1] + chunk[i];
                        pairs.set(pair, (pairs.get(pair) || 0) + 1);
                    }
                }
                // At least 12 of 13 letters belong to four characters, and
                // a two-letter fragment appears at least three times.
                const topFour = [...counts.values()].sort((a, b) => b - a)
                    .slice(0, 4).reduce((sum, count) => sum + count, 0);
                const mostCommonPair = Math.max(0, ...pairs.values());
                if (topFour >= 12 && mostCommonPair >= 3) return chunk.join('');
            }
        }
        return null;
    }

    // Detect consecutive repeated fragments, words and phrases, plus dominant repeated words.
    function findSelfRepetition(pureText, signature) {
        const maxRep = Math.max(1, Number(config.maxInternalRepeats) || 2);
        const required = maxRep + 1;
        const normalized = signature.normalize('NFC').toLowerCase();
        const words = normalized.match(/[\p{L}\p{N}_]+/gu) || [];

        // Repeated glued-together fragments, e.g. HelloHelloHello or hahaha.
        // Examine individual words to avoid manufacturing repeats across word boundaries.
        const gluedPattern = new RegExp(`([\\p{L}\\p{N}]{2,32}?)\\1{${maxRep},}`, 'u');
        for (const word of words) {
            const match = word.slice(0, 1024).match(gluedPattern);
            if (match) return { unit: match[1], count: Math.floor(match[0].length / match[1].length) };
        }

        // Also inspect text without emoji or emote nodes. Emoji inserted between
        // every word can otherwise split a repeated phrase in the DOM signature.
        const textWithoutEmoji = pureText.normalize('NFC').toLowerCase()
            .replace(/[^\p{L}\p{N}]/gu, '')
            .slice(0, 1024);
        const repeatedText = textWithoutEmoji.match(gluedPattern);
        if (repeatedText) {
            return { unit: repeatedText[1], count: Math.floor(repeatedText[0].length / repeatedText[1].length) };
        }

        // Consecutive words or phrases, allowing punctuation between them.
        const limit = Math.min(words.length, 256);
        for (let start = 0; start < limit; start++) {
            const maxUnit = Math.min(8, Math.floor((limit - start) / required));
            for (let size = 1; size <= maxUnit; size++) {
                let count = 1;
                while (start + (count + 1) * size <= limit) {
                    let same = true;
                    for (let i = 0; i < size; i++) {
                        if (words[start + i] !== words[start + count * size + i]) {
                            same = false;
                            break;
                        }
                    }
                    if (!same) break;
                    count++;
                }
                if (count >= required) {
                    return { unit: words.slice(start, start + size).join(' '), count };
                }
            }
        }

        // Catch non-adjacent repeated words when they make up much of the message.
        const counts = new Map();
        const totalLen = words.reduce((sum, word) => sum + word.length, 0);
        for (const word of words) {
            if (word.length < 3) continue;
            const count = (counts.get(word) || 0) + 1;
            counts.set(word, count);
            if (count >= required && (word.length * count) / totalLen >= 0.4) {
                return { unit: word, count };
            }
        }
        return null;
    }

    // Sørensen–Dice similarity coefficient (0.0 to 1.0)
    function getSimilarity(str1, str2) {
        if (str1 === str2) return 1;
        const l1 = str1.length, l2 = str2.length;
        if (l1 < 2 || l2 < 2) return 0;
        if (Math.min(l1, l2) / Math.max(l1, l2) < 0.5) return 0;
        const bg = new Map();
        for (let i = 0; i < l1 - 1; i++) { const b = str1.substring(i, i + 2); bg.set(b, (bg.get(b) || 0) + 1); }
        let inter = 0;
        for (let i = 0; i < l2 - 1; i++) { const b = str2.substring(i, i + 2); if (bg.get(b) > 0) { inter++; bg.set(b, bg.get(b) - 1); } }
        return (2 * inter) / (l1 + l2 - 2);
    }

    function countOccurrences(main, sub) {
        if (!sub || main.length <= sub.length) return 0;
        if (sub.length <= 3) {
            const esc = sub.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            return (main.match(new RegExp(`(^|\\s)${esc}(?=\\s|$)`, 'g')) || []).length;
        }
        return main.split(sub).length - 1;
    }

    function hideMessage(element, reason, user, text) {
        if (!element || element.style.display === 'none') return;
        element.style.display = 'none';
        hiddenElements.add(element);
        hiddenCount++;
        updateButtonState();
        if (config.logToConsole) {
            console.log(`%c[${t().hiddenTag} | ${reason}] %c${user}: %c${text}`,
                'color: #ff4a4a; font-weight: bold;', 'color: #a970ff; font-weight: bold;', 'color: #e0e0e0;');
        }
    }

    function restoreHiddenMessages() {
        hiddenElements.forEach(el => { if (el) el.style.display = ''; });
        hiddenElements.clear();
        messageCache.clear();
        hiddenCount = 0;
        updateButtonState();
    }

    // === MAIN MESSAGE PROCESSOR ===
    function processMessageNode(node) {
        let msgElement = node;
        if (!node.classList?.contains('chat-line__message') && !node.classList?.contains('seventv-message')) {
            msgElement = node.querySelector?.('.chat-line__message, .seventv-message');
        }
        if (!msgElement) return;
        // Count each observed chat message once, before any filtering or graylist bypass.
        if (config.showMessageRate && !rateSeen.has(msgElement)) {
            rateSeen.add(msgElement);
            rateTimes.push({ time: Date.now(), element: msgElement });
        }
        if (!config.enabled || msgElement.dataset.antispamProcessed) return;
        msgElement.dataset.antispamProcessed = 'true';

        // Run inside requestAnimationFrame so 7TV/BTTV/FFZ finish converting emote text into <img> tags before inspection
        requestAnimationFrame(() => {
            if (!config.enabled || msgElement.style.display === 'none') return;

            const { signature, pureText, isEmoteOnly, textForLetterRepeat, emojiText } = extractMessageData(msgElement);
            if (!signature) return;
            const username = getUsername(msgElement);
            const userLower = username.toLowerCase();

            // 1. Gray list: bypass all filtering and formatting for this user
            if (parsedGraylist.has(userLower)) return;

            // 2. Black list: always hide messages from this user
            if (parsedBlacklist.has(userLower)) {
                hideMessage(msgElement, t().reasonBlacklist, username, signature);
                return;
            }

            // 3. White list: if non-empty, hide everyone not on the white list
            if (parsedWhitelist.size > 0 && !parsedWhitelist.has(userLower)) {
                hideMessage(msgElement, t().reasonWhitelist, username, signature);
                return;
            }

            // Apply the emoji limit even when emote-only spam checks are bypassed.
            const repeatedEmoji = findRepeatedEmoji(emojiText, Number(config.maxSameEmoji));
            if (repeatedEmoji) {
                hideMessage(msgElement, t().reasonEmojiRepeat(repeatedEmoji.emoji, repeatedEmoji.count), username, signature);
                return;
            }

            // Text blacklist applies to message content, not the sender's username.
            const normalizedSignature = signature.normalize('NFC').replace(/\s+/g, ' ').toLowerCase();
            const blockedText = parsedTextBlacklist.find(text => normalizedSignature.includes(text));
            if (blockedText) {
                hideMessage(msgElement, t().reasonTextBlacklist(blockedText), username, signature);
                return;
            }

            // 4. Emote-only messages mode ('off' | 'hide' | 'ignore' | 'only')
            if (config.emoteOnlyMode === 'hide' && isEmoteOnly) {
                hideMessage(msgElement, t().reasonEmoteHide, username, signature);
                return;
            }
            if (config.emoteOnlyMode === 'only' && !isEmoteOnly) {
                hideMessage(msgElement, t().reasonEmoteOnly, username, signature);
                return;
            }
            if (config.emoteOnlyMode === 'ignore' && isEmoteOnly) {
                return; // Bypass all spam and repetition filters for emote-only messages
            }

            // 5. Ignore messages with links
            if (config.ignoreLinks && URL_REGEX.test(signature)) {
                hideMessage(msgElement, t().reasonLink, username, signature);
                return;
            }

            // 6. Ignore messages with @mentions
            if (config.ignoreMentions && MENTION_REGEX.test(signature)) {
                hideMessage(msgElement, t().reasonMention, username, signature);
                return;
            }

            // 7. Language Blacklist & Whitelist check (ignores emotes)
            const langViolation = checkLanguageFilters(pureText);
            if (langViolation) {
                hideMessage(msgElement, langViolation, username, signature);
                return;
            }

            // Hide messages with four or more consecutive identical letters.
            const repeatedLetters = textForLetterRepeat.match(/(\p{L})\1{3,}/iu);
            if (repeatedLetters) {
                const reason = config.lang === 'ru'
                    ? `Повтор букв: "${repeatedLetters[0]}"`
                    : `Repeated letters: "${repeatedLetters[0]}"`;
                hideMessage(msgElement, reason, username, signature);
                return;
            }

            // 8. Character flood check (long low-variety letter sequences)
            if (config.blockLowVariety) {
                const bad = findLowVarietyChunk(textForLetterRepeat);
                if (bad) { hideMessage(msgElement, t().reasonFlood(bad), username, signature); return; }
            }

            // 9. Internal self-repetition check
            if (config.blockSelfRepeat) {
                const rep = findSelfRepetition(pureText, signature);
                if (rep) { hideMessage(msgElement, t().reasonSelfRep(rep.unit, rep.count), username, signature); return; }
            }

            // 10. Anti-caps formatting (ignores emotes, links, and @mentions)
            if (config.antiCaps && !isEmoteOnly) {
                formatMessageText(msgElement);
            }

            // 11. Chat repetition & similarity check
            const now = Date.now();
            const twMs = config.timeWindowSec * 1000;
            const simThresh = config.similarityPercent / 100;
            let matchedKey = null, matchReason = '', spamWeight = 1;

            for (const [key, hist] of messageCache.entries()) {
                while (hist.length > 0 && (now - hist[0].time) > twMs) hist.shift();
                if (hist.length === 0) { messageCache.delete(key); continue; }
                if (signature === key) { matchedKey = key; matchReason = t().reasonExact; break; }
                const occ = countOccurrences(signature, key);
                if (occ > config.maxInternalRepeats) { matchedKey = key; matchReason = t().reasonInside(occ); spamWeight = occ; break; }
                const sim = getSimilarity(signature, key);
                if (sim >= simThresh) { matchedKey = key; matchReason = t().reasonSim(Math.round(sim * 100)); break; }
            }

            if (!matchedKey) { matchedKey = signature; messageCache.set(matchedKey, []); }
            const hist = messageCache.get(matchedKey);
            hist.push({ time: now, element: msgElement, user: username, text: signature, reason: matchReason, weight: spamWeight });

            const total = hist.reduce((s, i) => s + i.weight, 0);
            if (total > config.maxRepeats) {
                for (let i = 1; i < hist.length; i++) {
                    hideMessage(hist[i].element, hist[i].reason || t().reasonExact, hist[i].user, hist[i].text);
                }
            }
        });
    }

    // === STYLES ===
    function injectStyles() {
        if (document.getElementById('tw-antispam-styles')) return;
        const s = document.createElement('style');
        s.id = 'tw-antispam-styles';
        s.textContent = `
            .twas-parent-row {
                display: inline-flex !important;
                flex-direction: row !important;
                align-items: center !important;
                flex-wrap: nowrap !important;
            }
            #tw-antispam-wrapper {
                position: relative;
                display: inline-flex !important;
                align-items: center !important;
                flex-shrink: 0 !important;
                margin-left: 2px;
                vertical-align: middle;
            }
            #tw-antispam-btn {
                display: inline-flex !important;
                align-items: center !important;
                justify-content: center !important;
                gap: 3px;
                height: 30px;
                padding: 0 5px;
                border-radius: 4px;
                border: none;
                background: transparent;
                color: #efeff1;
                cursor: pointer;
                font-family: inherit;
                font-size: 12px;
                font-weight: 600;
                white-space: nowrap !important;
                flex-shrink: 0 !important;
                transition: background .15s;
            }
            #tw-antispam-btn:hover { background: rgba(255,255,255,.12); }
            #tw-antispam-btn svg { width: 18px; height: 18px; flex-shrink: 0; transition: fill .2s; }
            #tw-antispam-btn.active svg { fill: #00ff88; }
            #tw-antispam-btn.inactive svg { fill: #adadb8; opacity: .6; }
            #tw-antispam-rate {
                color: #dedee3; font-size: 11px; font-weight: 600;
                white-space: nowrap; margin-left: 2px;
            }
            #tw-antispam-badge {
                background: #2f2f35; color: #dedee3; padding: 1px 5px;
                border-radius: 10px; font-size: 11px; line-height: 1.2;
            }
            #tw-antispam-menu {
                display: none; position: fixed; width: 296px; max-width: calc(100vw - 16px);
                max-height: calc(100vh - 80px); overflow-y: auto; scrollbar-width: thin;
                scrollbar-color: #3a3a3d transparent;
                background: #18181b; border: 1px solid #2f2f35; border-radius: 8px;
                box-shadow: 0 8px 24px rgba(0,0,0,.8); padding: 12px 14px;
                z-index: 999999; color: #efeff1; font-size: 13px; user-select: none; box-sizing: border-box;
            }
            #tw-antispam-menu::-webkit-scrollbar { width: 6px; }
            #tw-antispam-menu::-webkit-scrollbar-thumb { background: #3a3a3d; border-radius: 3px; }
            #tw-antispam-menu.open { display: block; }
            .twas-header {
                display: flex; justify-content: space-between; align-items: center;
                padding-bottom: 8px; margin-bottom: 10px; border-bottom: 1px solid #2f2f35;
                font-weight: bold; font-size: 14px; position: sticky; top: -12px; background: #18181b;
                z-index: 2; margin-left: -14px; margin-right: -14px; padding-left: 14px; padding-right: 14px;
            }
            .twas-title-box { display: flex; align-items: center; gap: 6px; }
            .twas-header-controls { display: flex; align-items: center; gap: 6px; }
            #twas-lang-btn, #twas-info-btn {
                border-radius: 4px; color: #efeff1; cursor: pointer; font-size: 11px; font-weight: 700;
                transition: background .15s;
            }
            #twas-lang-btn { background: #2f2f35; border: 1px solid #3e3e46; padding: 2px 6px; }
            #twas-lang-btn:hover { background: #3e3e46; }
            #twas-info-btn {
                background: transparent; border: 1px solid #3e3e46;
                width: 22px; height: 22px; border-radius: 50%;
                display: inline-flex; align-items: center; justify-content: center; font-size: 12px;
            }
            #twas-info-btn:hover { background: #3e3e46; }
            #twas-save-status {
                font-size: 11px; color: #00ff88; font-weight: normal; opacity: 0; transition: opacity .2s;
            }
            #twas-save-status.visible { opacity: 1; }
            .twas-row {
                display: flex !important; justify-content: space-between !important; align-items: center !important;
                margin-bottom: 8px; gap: 10px; width: 100%;
            }
            .twas-text {
                flex: 1 1 auto !important; cursor: pointer; line-height: 1.25; color: #dedee3;
            }
            .twas-text:hover { color: #fff; }
            .twas-switch {
                position: relative !important; display: inline-block !important;
                width: 36px !important; min-width: 36px !important; max-width: 36px !important;
                height: 20px !important; flex: 0 0 36px !important; margin: 0 !important; padding: 0 !important; cursor: pointer;
            }
            .twas-switch input { opacity: 0 !important; width: 0 !important; height: 0 !important; position: absolute !important; }
            .twas-slider {
                position: absolute !important; cursor: pointer; top: 0 !important; left: 0 !important;
                right: 0 !important; bottom: 0 !important; background-color: #3a3a3d;
                transition: .2s; border-radius: 20px;
            }
            .twas-slider:before {
                position: absolute !important; content: ""; height: 14px !important; width: 14px !important;
                left: 3px !important; bottom: 3px !important; background-color: #fff;
                transition: .2s; border-radius: 50%;
            }
            .twas-switch input:checked + .twas-slider { background-color: #9147ff; }
            .twas-switch input:checked + .twas-slider:before { transform: translateX(16px); }
            .twas-input {
                width: 54px !important; flex: 0 0 54px !important; background: #0e0e10;
                border: 1px solid #3a3a3d; color: #fff; border-radius: 4px; padding: 3px 6px;
                text-align: center; font-size: 12px; box-sizing: border-box;
            }
            .twas-select {
                width: 126px !important; flex: 0 0 126px !important; background: #0e0e10;
                border: 1px solid #3a3a3d; color: #fff; border-radius: 4px; padding: 3px 4px;
                font-size: 11px; font-family: inherit; cursor: pointer; box-sizing: border-box;
            }
            .twas-input:focus, .twas-select:focus { border-color: #9147ff; outline: none; }
            .twas-divider { height: 1px; background: #2f2f35; margin: 8px 0; }
            /* Collapsible sections */
            .twas-list-section { margin-bottom: 2px; }
            .twas-list-header {
                display: flex !important; align-items: center; gap: 6px; cursor: pointer;
                padding: 4px 0; color: #dedee3; font-weight: 600; font-size: 12px;
            }
            .twas-list-header:hover { color: #fff; }
            .twas-list-count {
                margin-left: auto; font-size: 10px; background: #2f2f35;
                padding: 1px 6px; border-radius: 8px; color: #adadb8;
            }
            .twas-list-arrow {
                font-size: 9px; transition: transform .15s;
                display: inline-block; width: 12px; text-align: center;
            }
            .twas-list-section.expanded .twas-list-arrow { transform: rotate(90deg); }
            .twas-list-body { padding-left: 14px; padding-bottom: 8px; display: none; }
            .twas-list-section.expanded .twas-list-body { display: block; }
            .twas-textarea {
                width: 100% !important; min-height: 52px; background: #0e0e10;
                border: 1px solid #3a3a3d; color: #fff; border-radius: 4px;
                padding: 6px 8px; font-size: 12px; font-family: inherit;
                resize: vertical; box-sizing: border-box; margin-top: 4px;
            }
            .twas-textarea:focus { border-color: #9147ff; outline: none; }
            .twas-list-hint { font-size: 10px; color: #777; margin-top: 4px; line-height: 1.35; }
            /* Language chips grid */
            .twas-lang-grid {
                display: grid; grid-template-columns: 1fr 1fr; gap: 4px; margin-top: 4px;
            }
            .twas-lang-chip {
                display: flex; align-items: center; gap: 5px;
                padding: 4px 6px; border-radius: 4px; background: #0e0e10;
                border: 1px solid #2f2f35; color: #adadb8; font-size: 11px;
                cursor: pointer; transition: all .15s; text-align: left;
            }
            .twas-lang-chip:hover { border-color: #53535f; color: #efeff1; }
            .twas-lang-chip .code {
                font-weight: 700; font-size: 10px; color: #777;
                background: #1f1f23; padding: 1px 4px; border-radius: 3px;
            }
            .twas-lang-chip.active-black {
                background: rgba(255, 74, 74, 0.16); border-color: #ff4a4a; color: #fff;
            }
            .twas-lang-chip.active-black .code { background: #ff4a4a; color: #fff; }
            .twas-lang-chip.active-white {
                background: rgba(145, 71, 255, 0.22); border-color: #9147ff; color: #fff;
            }
            .twas-lang-chip.active-white .code { background: #9147ff; color: #fff; }
            .twas-btn-group { display: flex; gap: 6px; margin-top: 6px; }
            .twas-btn-action {
                flex: 1; background: #2f2f35; color: #efeff1; border: none; border-radius: 4px;
                padding: 6px 4px; cursor: pointer; font-weight: 600; font-size: 11px; transition: background .15s;
            }
            .twas-btn-action:hover { background: #3e3e46; }
            /* Info modal overlay */
            #twas-info-overlay {
                display: none; position: fixed; inset: 0;
                background: rgba(0,0,0,.75); z-index: 2000000;
                justify-content: center; align-items: center;
            }
            #twas-info-overlay.open { display: flex; }
            #twas-info-modal {
                width: 520px; max-width: calc(100vw - 32px); max-height: calc(100vh - 64px);
                background: #18181b; border: 1px solid #2f2f35; border-radius: 12px;
                overflow: hidden; display: flex; flex-direction: column;
                box-shadow: 0 16px 48px rgba(0,0,0,.8);
            }
            .twas-info-header {
                display: flex; justify-content: space-between; align-items: center;
                padding: 14px 18px; border-bottom: 1px solid #2f2f35;
                font-weight: bold; font-size: 15px; flex-shrink: 0; color: #efeff1;
            }
            #twas-info-close {
                background: transparent; border: none; color: #dedee3;
                font-size: 22px; cursor: pointer; width: 30px; height: 30px;
                border-radius: 50%; display: flex; align-items: center; justify-content: center;
                transition: background .15s;
            }
            #twas-info-close:hover { background: #2f2f35; color: #fff; }
            .twas-info-content {
                padding: 14px 18px; overflow-y: auto; font-size: 13px; line-height: 1.55;
                scrollbar-width: thin; scrollbar-color: #3a3a3d transparent;
            }
            .twas-info-content::-webkit-scrollbar { width: 6px; }
            .twas-info-content::-webkit-scrollbar-thumb { background: #3a3a3d; border-radius: 3px; }
            .twas-info-content h3 {
                color: #a970ff; margin: 14px 0 4px; font-size: 13px; font-weight: 700;
            }
            .twas-info-content h3:first-child { margin-top: 0; }
            .twas-info-content p { color: #b4b4bc; margin: 0 0 6px; }
            .twas-info-content b { color: #dedee3; }
            .twas-info-content code {
                background: #2f2f35; padding: 1px 5px; border-radius: 3px; font-size: 12px; color: #efeff1;
            }
        `;
        document.head.appendChild(s);
    }

    // === SMART MENU POSITIONING ===
    function positionMenu() {
        const btn = document.getElementById('tw-antispam-btn');
        const menu = document.getElementById('tw-antispam-menu');
        if (!btn || !menu || !menu.classList.contains('open')) return;
        const bR = btn.getBoundingClientRect();
        const mW = menu.offsetWidth || 296;
        const mH = menu.offsetHeight || 360;
        const pad = 8;
        let left = bR.left;
        const chat = btn.closest('.stream-chat, .chat-shell, .chat-room');
        if (chat) {
            const cR = chat.getBoundingClientRect();
            if (cR.width >= mW + 12) left = Math.max(cR.left + 6, Math.min(left, cR.right - mW - 6));
        }
        left = Math.max(pad, Math.min(left, window.innerWidth - mW - pad));
        let top = bR.top - mH - 8;
        if (top < pad) top = Math.min(bR.bottom + 8, window.innerHeight - mH - pad);
        menu.style.left = `${Math.round(left)}px`;
        menu.style.top = `${Math.round(top)}px`;
    }

    function updateButtonState() {
        const btn = document.getElementById('tw-antispam-btn');
        const badge = document.getElementById('tw-antispam-badge');
        if (!btn || !badge) return;
        btn.className = config.enabled ? 'active' : 'inactive';
        btn.title = config.enabled ? t().tooltipOn(hiddenCount) : t().tooltipOff;
        badge.textContent = hiddenCount;
        badge.style.display = hiddenCount > 0 ? 'inline-block' : 'none';
        updateMessageRate();
    }

    // === INFO CONTENT (HTML per language) ===
    function getInfoHTML() {
        if (config.lang === 'ru') return `
            <h3>🛡️ Главный переключатель</h3>
            <p>Включает/выключает весь фильтр. Когда выключен — чат работает как обычно.</p>
            <h3>😀 Только смайлы (7TV / Twitch / BTTV / FFZ)</h3>
            <p>Управляет сообщениями, состоящими на 100% из смайлов (без обычного текста):</p>
            <p>• <b>Фильтр спама:</b> проверяет смайлы на повторы наравне с обычными сообщениями.<br>
               • <b>Скрывать все:</b> полностью удаляет из чата сообщения, состоящие только из смайлов.<br>
               • <b>Не фильтровать:</b> пропускает любые сообщения из смайлов без ограничений.<br>
               • <b>Только они:</b> скрывает весь текст и оставляет в чате ТОЛЬКО смайловые сообщения.</p>
            <h3>🔤 Анти-Капс + Заглавная</h3>
            <p>Первая буква (RU/EN) делается заглавной, остальные — строчными. Смайлы 7TV, ссылки и @упоминания не изменяются.</p>
            <h3>🌀 Флуд буквами и 🔁 Самоповторы</h3>
            <p>Блокирует затянутые крики (<code>ГОООООЛ</code>, <code>ХАХАХАХА</code>) и склеенные/повторяющиеся слова внутри одного сообщения (<code>ПриветПриветПривет</code>, <code>KEKW KEKW KEKW</code>).</p>
            <h3>🌐 Чёрный и Белый списки языков (13 языков)</h3>
            <p><b>Чёрный список:</b> скрывает сообщение при наличии букв выбранного языка.<br>
               <b>Белый список:</b> разрешает только буквы из алфавитов выбранных языков. Смайлы игнорируются.</p>
            <h3>⬛⬜🟦 Списки пользователей</h3>
            <p><b>Чёрный:</b> всегда скрывать юзера. <b>Белый:</b> показывать только их (если не пуст). <b>Серый:</b> отключить все фильтры для юзера.</p>
        `;
        return `
            <h3>🛡️ Master Switch</h3>
            <p>Enables/disables the entire filter. When off, chat works as normal.</p>
            <h3>😀 Emote-Only Messages (7TV / Twitch / BTTV / FFZ)</h3>
            <p>Controls how messages consisting 100% of emotes (with no regular text) are handled:</p>
            <p>• <b>Filter spam:</b> checks emote messages for repeats just like normal text.<br>
               • <b>Hide all:</b> hides all messages that contain only emotes.<br>
               • <b>Don't filter:</b> lets all emote-only messages through without spam checks.<br>
               • <b>Show ONLY them:</b> hides all text messages and shows ONLY emote-only messages.</p>
            <h3>🔤 Anti-Caps + Capitalize</h3>
            <p>The first letter (EN/RU) is capitalized, the rest are lowercased. 7TV emotes, links, and @mentions are preserved as-is.</p>
            <h3>🌀 Char Flood &amp; 🔁 Self-Repeats</h3>
            <p>Blocks character flood (<code>GOOOOAL</code>, <code>HAHAHAHA</code>) and repeated words/emotes inside a single message (<code>HelloHelloHello</code>, <code>KEKW KEKW KEKW</code>).</p>
            <h3>🌐 Language Blacklist &amp; Whitelist (13 Languages)</h3>
            <p><b>Blacklist:</b> hides messages containing characters from selected languages.<br>
               <b>Whitelist:</b> allows ONLY letters belonging to the alphabets of selected languages. Emotes are ignored.</p>
            <h3>⬛⬜🟦 User Lists</h3>
            <p><b>Blacklist:</b> always hide user. <b>Whitelist:</b> show only listed users (when non-empty). <b>Graylist:</b> exempt user from all filters.</p>
        `;
    }

    // Render language selection chips inside Blacklist and Whitelist grids
    function renderLanguageChips(menu) {
        const buildGrid = (containerId, listKey, activeClass, countId) => {
            const grid = menu.querySelector(containerId);
            const countBadge = menu.querySelector(countId);
            if (!grid) return;
            grid.innerHTML = '';
            const activeSet = new Set(config[listKey] || []);
            if (countBadge) countBadge.textContent = activeSet.size;

            for (const [code, def] of Object.entries(LANGUAGES)) {
                const btn = document.createElement('button');
                btn.type = 'button';
                const isActive = activeSet.has(code);
                btn.className = `twas-lang-chip ${isActive ? activeClass : ''}`;
                const label = config.lang === 'ru' ? def.nameRu : def.nameEn;
                btn.innerHTML = `<span class="code">${code.toUpperCase()}</span><span>${label}</span>`;
                btn.addEventListener('click', () => {
                    const idx = config[listKey].indexOf(code);
                    if (idx === -1) config[listKey].push(code);
                    else config[listKey].splice(idx, 1);
                    saveConfig();
                    renderLanguageChips(menu);
                });
                grid.appendChild(btn);
            }
        };

        buildGrid('#twas-lang-black-grid', 'langBlacklist', 'active-black', '#twas-lang-black-count');
        buildGrid('#twas-lang-white-grid', 'langWhitelist', 'active-white', '#twas-lang-white-count');
    }

    // === APPLY LANGUAGE TO ALL UI ELEMENTS ===
    function applyLanguageToUI() {
        const menu = document.getElementById('tw-antispam-menu');
        if (!menu) return;
        const ls = t();
        menu.querySelectorAll('[data-i18n]').forEach(el => {
            const key = el.getAttribute('data-i18n');
            if (typeof ls[key] === 'string') el.textContent = ls[key];
        });
        menu.querySelector('#twas-restore').title = ls.btnRestoreTitle;
        menu.querySelector('#twas-defaults').title = ls.btnResetTitle;
        menu.querySelector('#twas-lang-btn').textContent = config.lang.toUpperCase();
        menu.querySelectorAll('.twas-textarea').forEach(ta => { ta.placeholder = ta.id === 'twas-text-blacklist' ? ls.textBlacklistPlaceholder : ls.listPlaceholder; });
        renderLanguageChips(menu);

        const infoTitle = document.getElementById('twas-info-title');
        if (infoTitle) infoTitle.textContent = ls.infoTitle;
        const infoContent = document.getElementById('twas-info-content');
        if (infoContent) infoContent.innerHTML = getInfoHTML();
        updateButtonState();
    }

    // === CREATE UI ===
    function createUI() {
        if (document.getElementById('tw-antispam-wrapper')) return;

        const buttonsContainer = document.querySelector('.chat-input__buttons-container');
        const points = document.querySelector('[data-test-selector="community-points-summary"], .community-points-summary');
        if (!buttonsContainer && !points) return;

        injectStyles();

        const wrapper = document.createElement('div');
        wrapper.id = 'tw-antispam-wrapper';
        wrapper.innerHTML = `
            <button id="tw-antispam-btn" class="${config.enabled ? 'active' : 'inactive'}">
                <svg viewBox="0 0 24 24"><path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm-1 15l-4-4 1.41-1.41L11 13.17l5.59-5.59L18 9l-7 7z"/></svg>
                <span id="tw-antispam-badge" style="display:none">0</span>
            </button>
            <span id="tw-antispam-rate" style="display:none"></span>
        `;

        // Insert into horizontal button row so it never wraps to a second line
        if (buttonsContainer && buttonsContainer.firstElementChild) {
            const leftBar = buttonsContainer.firstElementChild;
            leftBar.classList.add('twas-parent-row');
            let pointsDirectChild = null;
            if (points && leftBar.contains(points)) {
                let cur = points;
                while (cur && cur.parentElement !== leftBar) cur = cur.parentElement;
                pointsDirectChild = cur;
            }
            if (pointsDirectChild) leftBar.insertBefore(wrapper, pointsDirectChild.nextSibling);
            else leftBar.appendChild(wrapper);
        } else if (points && points.parentElement) {
            points.parentElement.classList.add('twas-parent-row');
            points.parentElement.insertBefore(wrapper, points.nextSibling);
        }

        let menu = document.getElementById('tw-antispam-menu');
        if (menu) menu.remove();
        menu = document.createElement('div');
        menu.id = 'tw-antispam-menu';
        menu.innerHTML = `
            <div class="twas-header">
                <div class="twas-title-box">
                    <span data-i18n="title"></span>
                    <span id="twas-save-status" data-i18n="saved"></span>
                </div>
                <div class="twas-header-controls">
                    <button id="twas-lang-btn" title="Switch Language (EN / RU)">${config.lang.toUpperCase()}</button>
                    <button id="twas-info-btn" title="Info">i</button>
                    <label class="twas-switch">
                        <input type="checkbox" id="twas-enabled" ${config.enabled ? 'checked' : ''}>
                        <span class="twas-slider"></span>
                    </label>
                </div>
            </div>
            <div class="twas-row">
                <span class="twas-text" data-for="twas-anticaps" data-i18n="antiCaps"></span>
                <label class="twas-switch"><input type="checkbox" id="twas-anticaps" ${config.antiCaps ? 'checked' : ''}><span class="twas-slider"></span></label>
            </div>
            <div class="twas-row">
                <span class="twas-text" data-for="twas-lowvar" data-i18n="lowVar"></span>
                <label class="twas-switch"><input type="checkbox" id="twas-lowvar" ${config.blockLowVariety ? 'checked' : ''}><span class="twas-slider"></span></label>
            </div>
            <div class="twas-row">
                <span class="twas-text" data-for="twas-selfrep" data-i18n="selfRep"></span>
                <label class="twas-switch"><input type="checkbox" id="twas-selfrep" ${config.blockSelfRepeat ? 'checked' : ''}><span class="twas-slider"></span></label>
            </div>
            <div class="twas-row">
                <span class="twas-text" data-for="twas-rate" data-i18n="messageRate"></span>
                <label class="twas-switch"><input type="checkbox" id="twas-rate" ${config.showMessageRate ? 'checked' : ''}><span class="twas-slider"></span></label>
            </div>
            <div class="twas-row">
                <span class="twas-text" data-for="twas-log" data-i18n="logConsole"></span>
                <label class="twas-switch"><input type="checkbox" id="twas-log" ${config.logToConsole ? 'checked' : ''}><span class="twas-slider"></span></label>
            </div>
            <div class="twas-row">
                <span class="twas-text" data-for="twas-links" data-i18n="ignoreLinks"></span>
                <label class="twas-switch"><input type="checkbox" id="twas-links" ${config.ignoreLinks ? 'checked' : ''}><span class="twas-slider"></span></label>
            </div>
            <div class="twas-row">
                <span class="twas-text" data-for="twas-mentions" data-i18n="ignoreMentions"></span>
                <label class="twas-switch"><input type="checkbox" id="twas-mentions" ${config.ignoreMentions ? 'checked' : ''}><span class="twas-slider"></span></label>
            </div>
            <div class="twas-row">
                <span class="twas-text" data-i18n="emoteModeLabel"></span>
                <select id="twas-emote-mode" class="twas-select">
                    <option value="off" data-i18n="emoteModeOff"></option>
                    <option value="hide" data-i18n="emoteModeHide"></option>
                    <option value="ignore" data-i18n="emoteModeIgnore"></option>
                    <option value="only" data-i18n="emoteModeOnly"></option>
                </select>
            </div>
            <div class="twas-divider"></div>
            <div class="twas-row"><span class="twas-text" data-i18n="maxRepChat"></span><input type="number" id="twas-maxrep" class="twas-input" min="1" max="20" value="${config.maxRepeats}"></div>
            <div class="twas-row"><span class="twas-text" data-i18n="maxRepIn"></span><input type="number" id="twas-intrep" class="twas-input" min="1" max="10" value="${config.maxInternalRepeats}"></div>
            <div class="twas-row"><span class="twas-text" data-i18n="maxSameEmoji"></span><input type="number" id="twas-emoji-limit" class="twas-input" min="0" max="100" value="${config.maxSameEmoji}"></div>
            <div class="twas-row"><span class="twas-text" data-i18n="simThresh"></span><input type="number" id="twas-sim" class="twas-input" min="50" max="100" step="5" value="${config.similarityPercent}"></div>
            <div class="twas-row"><span class="twas-text" data-i18n="chatMem"></span><input type="number" id="twas-time" class="twas-input" min="10" max="600" step="10" value="${config.timeWindowSec}"></div>
            <div class="twas-divider"></div>
            <div class="twas-list-section" id="twas-sec-lang-black">
                <div class="twas-list-header">
                    <span class="twas-list-arrow">▶</span>
                    <span data-i18n="langBlacklist"></span>
                    <span class="twas-list-count" id="twas-lang-black-count">0</span>
                </div>
                <div class="twas-list-body">
                    <div class="twas-lang-grid" id="twas-lang-black-grid"></div>
                    <div class="twas-list-hint" data-i18n="langBlacklistHint"></div>
                </div>
            </div>
            <div class="twas-list-section" id="twas-sec-lang-white">
                <div class="twas-list-header">
                    <span class="twas-list-arrow">▶</span>
                    <span data-i18n="langWhitelist"></span>
                    <span class="twas-list-count" id="twas-lang-white-count">0</span>
                </div>
                <div class="twas-list-body">
                    <div class="twas-lang-grid" id="twas-lang-white-grid"></div>
                    <div class="twas-list-hint" data-i18n="langWhitelistHint"></div>
                </div>
            </div>
            <div class="twas-divider"></div>
            <div class="twas-list-section" id="twas-list-text-black">
                <div class="twas-list-header"><span class="twas-list-arrow">▶</span><span data-i18n="textBlacklist"></span></div>
                <div class="twas-list-body">
                    <textarea id="twas-text-blacklist" class="twas-textarea" rows="3"></textarea>
                    <div class="twas-list-hint" data-i18n="textBlacklistHint"></div>
                </div>
            </div>
            <div class="twas-list-section" id="twas-list-black">
                <div class="twas-list-header"><span class="twas-list-arrow">▶</span><span data-i18n="blacklist"></span></div>
                <div class="twas-list-body">
                    <textarea id="twas-blacklist" class="twas-textarea" rows="3"></textarea>
                    <div class="twas-list-hint" data-i18n="blacklistHint"></div>
                </div>
            </div>
            <div class="twas-list-section" id="twas-list-white">
                <div class="twas-list-header"><span class="twas-list-arrow">▶</span><span data-i18n="whitelist"></span></div>
                <div class="twas-list-body">
                    <textarea id="twas-whitelist" class="twas-textarea" rows="3"></textarea>
                    <div class="twas-list-hint" data-i18n="whitelistHint"></div>
                </div>
            </div>
            <div class="twas-list-section" id="twas-list-gray">
                <div class="twas-list-header"><span class="twas-list-arrow">▶</span><span data-i18n="graylist"></span></div>
                <div class="twas-list-body">
                    <textarea id="twas-graylist" class="twas-textarea" rows="3"></textarea>
                    <div class="twas-list-hint" data-i18n="graylistHint"></div>
                </div>
            </div>
            <div class="twas-divider"></div>
            <div class="twas-btn-group">
                <button class="twas-btn-action" id="twas-restore" data-i18n="btnRestore"></button>
                <button class="twas-btn-action" id="twas-defaults" data-i18n="btnReset"></button>
            </div>
        `;

        let infoOverlay = document.getElementById('twas-info-overlay');
        if (infoOverlay) infoOverlay.remove();
        infoOverlay = document.createElement('div');
        infoOverlay.id = 'twas-info-overlay';
        infoOverlay.innerHTML = `
            <div id="twas-info-modal">
                <div class="twas-info-header">
                    <span>ℹ️ <span id="twas-info-title"></span></span>
                    <button id="twas-info-close">×</button>
                </div>
                <div class="twas-info-content" id="twas-info-content"></div>
            </div>
        `;

        document.body.appendChild(menu);
        document.body.appendChild(infoOverlay);

        menu.querySelector('#twas-emote-mode').value = config.emoteOnlyMode || 'off';
        menu.querySelector('#twas-text-blacklist').value = config.textBlacklist;
        menu.querySelector('#twas-blacklist').value = config.blacklist;
        menu.querySelector('#twas-whitelist').value = config.whitelist;
        menu.querySelector('#twas-graylist').value = config.graylist;

        applyLanguageToUI();

        const shieldBtn = wrapper.querySelector('#tw-antispam-btn');
        shieldBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            menu.classList.toggle('open');
            if (menu.classList.contains('open')) positionMenu();
        });
        menu.addEventListener('click', (e) => e.stopPropagation());

        menu.querySelector('#twas-lang-btn').addEventListener('click', () => {
            config.lang = config.lang === 'en' ? 'ru' : 'en';
            applyLanguageToUI();
            saveConfig();
        });

        menu.querySelector('#twas-info-btn').addEventListener('click', () => {
            infoOverlay.classList.add('open');
            infoOverlay.querySelector('#twas-info-content').innerHTML = getInfoHTML();
        });
        infoOverlay.querySelector('#twas-info-close').addEventListener('click', () => infoOverlay.classList.remove('open'));
        infoOverlay.addEventListener('click', (e) => { if (e.target === infoOverlay) infoOverlay.classList.remove('open'); });

        menu.querySelectorAll('.twas-text[data-for]').forEach(span => {
            span.addEventListener('click', () => {
                const cb = menu.querySelector('#' + span.dataset.for);
                if (cb) { cb.checked = !cb.checked; cb.dispatchEvent(new Event('change')); }
            });
        });

        menu.querySelectorAll('.twas-list-header').forEach(hdr => {
            hdr.addEventListener('click', () => {
                hdr.parentElement.classList.toggle('expanded');
                positionMenu();
            });
        });

        const bindToggle = (id, key) => {
            menu.querySelector(id).addEventListener('change', (e) => {
                config[key] = e.target.checked;
                saveConfig();
                updateButtonState();
            });
        };
        bindToggle('#twas-enabled', 'enabled');
        bindToggle('#twas-anticaps', 'antiCaps');
        bindToggle('#twas-lowvar', 'blockLowVariety');
        bindToggle('#twas-selfrep', 'blockSelfRepeat');
        bindToggle('#twas-log', 'logToConsole');
        menu.querySelector('#twas-rate').addEventListener('change', (e) => {
            config.showMessageRate = e.target.checked;
            rateTimes = [];
            saveConfig();
            updateMessageRate();
        });
        bindToggle('#twas-links', 'ignoreLinks');
        bindToggle('#twas-mentions', 'ignoreMentions');

        menu.querySelector('#twas-emote-mode').addEventListener('change', (e) => {
            config.emoteOnlyMode = e.target.value;
            saveConfig();
        });

        const bindNumber = (id, key, min, max) => {
            const input = menu.querySelector(id);
            const saveNum = (clampInput) => {
                let v = parseInt(input.value, 10);
                if (isNaN(v)) {
                    if (!clampInput) return;
                    v = DEFAULT_CONFIG[key];
                }
                v = Math.max(min, Math.min(max, v));
                if (clampInput) input.value = v;
                config[key] = v;
                saveConfig();
            };
            input.addEventListener('input', () => saveNum(false));
            input.addEventListener('keyup', () => saveNum(false));
            input.addEventListener('change', () => saveNum(true));
            input.addEventListener('blur', () => saveNum(true));
        };
        bindNumber('#twas-maxrep', 'maxRepeats', 1, 20);
        bindNumber('#twas-intrep', 'maxInternalRepeats', 1, 10);
        bindNumber('#twas-emoji-limit', 'maxSameEmoji', 0, 100);
        bindNumber('#twas-sim', 'similarityPercent', 50, 100);
        bindNumber('#twas-time', 'timeWindowSec', 10, 600);

        const bindList = (id, configKey, parseSetter) => {
            const ta = menu.querySelector(id);
            const updateList = () => {
                config[configKey] = ta.value;
                parseSetter(parseList(ta.value));
                saveConfig();
            };
            ta.addEventListener('input', updateList);
            ta.addEventListener('change', updateList);
            ta.addEventListener('blur', updateList);
        };
        const textBlacklistInput = menu.querySelector('#twas-text-blacklist');
        const updateTextBlacklist = () => {
            config.textBlacklist = textBlacklistInput.value;
            parsedTextBlacklist = parseTextBlacklist(config.textBlacklist);
            saveConfig();
        };
        textBlacklistInput.addEventListener('input', updateTextBlacklist);
        textBlacklistInput.addEventListener('change', updateTextBlacklist);
        bindList('#twas-blacklist', 'blacklist', (s) => parsedBlacklist = s);
        bindList('#twas-whitelist', 'whitelist', (s) => parsedWhitelist = s);
        bindList('#twas-graylist', 'graylist', (s) => parsedGraylist = s);

        menu.querySelector('#twas-restore').addEventListener('click', restoreHiddenMessages);

        menu.querySelector('#twas-defaults').addEventListener('click', () => {
            const curLang = config.lang;
            config = { ...DEFAULT_CONFIG, lang: curLang, langBlacklist: [], langWhitelist: [] };
            parsedTextBlacklist = parseTextBlacklist(config.textBlacklist);
            parsedBlacklist = parseList(config.blacklist);
            parsedWhitelist = parseList(config.whitelist);
            parsedGraylist = parseList(config.graylist);
            saveConfig();
            wrapper.remove(); menu.remove(); infoOverlay.remove();
            createUI();
            const nm = document.getElementById('tw-antispam-menu');
            if (nm) { nm.classList.add('open'); positionMenu(); }
        });
    }

    // === GLOBAL EVENT HANDLERS ===
    function handleDocClick() {
        const m = document.getElementById('tw-antispam-menu');
        if (m && m.classList.contains('open')) m.classList.remove('open');
    }
    function handleEscape(e) {
        if (e.key === 'Escape') {
            const ov = document.getElementById('twas-info-overlay');
            if (ov && ov.classList.contains('open')) ov.classList.remove('open');
        }
    }
    document.addEventListener('click', handleDocClick);
    document.addEventListener('keydown', handleEscape);
    window.addEventListener('resize', positionMenu);

    // === CHAT OBSERVER ===
    function attachChatObserver() {
        const container = document.querySelector('.chat-scrollable-area__message-container, .seventv-chat-list');
        if (container && container !== currentChatContainer) {
            if (chatObserver) chatObserver.disconnect();
            currentChatContainer = container;
            rateTimes = [];
            updateMessageRate();
            chatObserver = new MutationObserver((muts) => {
                const selector = '.chat-line__message, .seventv-message';
                for (const mut of muts) for (const node of mut.addedNodes) {
                    if (node.nodeType !== 1) continue;
                    const messages = [];
                    if (node.matches(selector)) messages.push(node);
                    messages.push(...node.querySelectorAll(selector));
                    for (const message of messages) {
                        // Nested 7TV/Twitch wrappers represent the same chat line.
                        if (message.parentElement?.closest(selector)) continue;
                        processMessageNode(message);
                    }
                }
            });
            chatObserver.observe(currentChatContainer, { childList: true, subtree: true });
        }
    }

    // === INITIALIZATION ===
    attachChatObserver();
    createUI();

    const rateInterval = setInterval(() => {
        if (location.pathname !== ratePath) {
            ratePath = location.pathname;
            rateTimes = [];
        }
        updateMessageRate();
    }, 1000);

    const mainInterval = setInterval(() => {
        attachChatObserver();
        createUI();
        const now = Date.now();
        const twMs = config.timeWindowSec * 1000;
        messageCache.forEach((hist, key) => {
            const valid = hist.filter(i => (now - i.time) <= twMs);
            if (valid.length === 0) messageCache.delete(key);
            else messageCache.set(key, valid);
        });
    }, 2000);

    // === CLEANUP FUNCTION ===
    window.__twAntiSpamCleanup = function() {
        clearInterval(mainInterval);
        clearInterval(rateInterval);
        if (chatObserver) chatObserver.disconnect();
        document.removeEventListener('click', handleDocClick);
        document.removeEventListener('keydown', handleEscape);
        window.removeEventListener('resize', positionMenu);
        window.removeEventListener('beforeunload', handleBeforeUnload);
        document.getElementById('tw-antispam-wrapper')?.remove();
        document.getElementById('tw-antispam-menu')?.remove();
        document.getElementById('twas-info-overlay')?.remove();
        document.getElementById('tw-antispam-styles')?.remove();
    };

    console.log(`%c${t().initLog}`, 'color: #00ff88; font-weight: bold; font-size: 14px;');
})();
