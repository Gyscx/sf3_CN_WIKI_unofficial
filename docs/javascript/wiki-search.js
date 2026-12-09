/*
 * 全站搜索：套装 / 装备 / 派系 / 人物 / 剧情 / 站点页面统一检索。
 * 图鉴数据按需加载；站内页面索引位于 search-index.js。
 * 快捷键：Ctrl+K 或 / 打开，Esc 关闭。
 */
(function () {
    'use strict';

    var root = (window.SF3Codex && window.SF3Codex.root) || new URL('../', document.currentScript.src);
    var codexIndex = [];
    var pageIndex = [];
    var codexReady = false;
    var pagesReady = false;
    var loadingStarted = false;

    var TYPE_LABEL = {
        character: '人物',
        story: '剧情',
        faction: '派系',
        page: '页面'
    };

    function esc(value) {
        return String(value == null ? '' : value)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;').replace(/'/g, '&#039;');
    }

    function normalize(value) {
        return String(value == null ? '' : value).toLowerCase().replace(/\s+/g, ' ').trim();
    }

    function categoryPage(type) {
        return ({
            set: 'codex_sets.html',
            weapon: 'codex_weapon.html',
            armor: 'codex_armor.html',
            helmet: 'codex_helmet.html',
            ranged: 'codex_ranged.html',
            dye: 'codex_dye.html',
            skin: 'codex_skin.html'
        })[type] || 'codex.html';
    }

    function buildCodexIndex() {
        var C = window.SF3Codex;
        if (!C) { codexReady = true; return; }
        var sets = C.sets();
        codexIndex = sets.map(function (s) {
            var pieces = C.pieces(s) || [];
            var pieceName = s.standalone && s[s.type] && s[s.type].name ? s[s.type].name : '';
            var title = pieceName || s.name || '';
            var subtitleParts = [
                C.factionName(s.faction),
                C.rarityName(s.rarity),
                s.standalone ? '独立装备' : '套装'
            ].filter(Boolean);
            var url;
            if (s.link) {
                url = C.setUrl(s);
            } else {
                var searchName = title || s.name || '';
                url = new URL(categoryPage(s.standalone ? s.type : 'set') +
                    '?q=' + encodeURIComponent(searchName), root).href;
            }
            var image = s.image || (s.armor && s.armor.image) ||
                (s.weapon && s.weapon.image) || (s.helmet && s.helmet.image) ||
                (s.ranged && s.ranged.image) || '';
            var text = normalize([
                s.name, pieceName, s.bonus,
                C.factionName(s.faction), C.rarityName(s.rarity)
            ].concat(pieces).join(' '));
            return {
                kind: 'codex',
                title: title,
                subtitle: subtitleParts.join(' · '),
                url: url,
                image: image ? new URL(image, root).href : '',
                rarity: s.rarity,
                pieces: pieces,
                text: text
            };
        }).filter(function (item) { return item.title; });
        codexReady = true;
    }

    function loadPageIndex() {
        if (window.SF3_SEARCH_PAGES) return Promise.resolve();
        return new Promise(function (resolve) {
            var script = document.createElement('script');
            script.src = new URL('javascript/search-index.js', root).href;
            script.onload = function () { resolve(); };
            script.onerror = function () { resolve(); };
            document.head.appendChild(script);
        });
    }

    function buildPageIndex() {
        pageIndex = (window.SF3_SEARCH_PAGES || []).map(function (entry) {
            return {
                kind: 'page',
                type: entry.type || 'page',
                title: entry.title || '',
                subtitle: TYPE_LABEL[entry.type] || '页面',
                desc: entry.desc || '',
                url: new URL(entry.url, root).href,
                text: normalize([entry.title, entry.desc, entry.text].join(' '))
            };
        }).filter(function (item) { return item.title && item.url; });
        pagesReady = true;
    }

    function ensureIndexes() {
        var tasks = [];
        if (!codexReady) {
            if (window.CODEX_SETS) {
                buildCodexIndex();
            } else if (window.SF3Codex) {
                tasks.push(window.SF3Codex.ensureData().then(buildCodexIndex).catch(function () {
                    codexReady = true;
                }));
            } else {
                codexReady = true;
            }
        }
        if (!pagesReady) {
            if (window.SF3_SEARCH_PAGES) {
                buildPageIndex();
            } else {
                tasks.push(loadPageIndex().then(buildPageIndex).catch(function () {
                    pagesReady = true;
                }));
            }
        }
        return Promise.all(tasks);
    }

    function score(item, query, terms) {
        if (!terms.every(function (term) { return item.text.indexOf(term) !== -1; })) return -1;
        var title = normalize(item.title);
        var subtitle = normalize(item.subtitle);
        if (title === query) return 0;
        if (title.indexOf(query) === 0) return 1;
        if (title.indexOf(query) !== -1) return 2;
        if (subtitle.indexOf(query) !== -1) return 3;
        if (terms.every(function (term) { return title.indexOf(term) !== -1; })) return 4;
        return 5;
    }

    function matchedPieces(item, terms) {
        if (!item.pieces || !item.pieces.length) return [];
        var title = normalize(item.title);
        return item.pieces.filter(function (name) {
            var lower = normalize(name);
            if (lower === title) return false;
            return terms.some(function (term) { return lower.indexOf(term) !== -1; });
        }).slice(0, 3);
    }

    function ensureUi() {
        if (document.getElementById('wikiSearchOverlay')) return null;
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'wiki-search-btn';
        btn.setAttribute('aria-label', '搜索全站');
        btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" ' +
            'stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle>' +
            '<path d="m20 20-3.5-3.5"></path></svg><span>搜索全站</span>';
        var header = document.querySelector('header.top');
        (header || document.body).appendChild(btn);

        var overlay = document.createElement('div');
        overlay.id = 'wikiSearchOverlay';
        overlay.className = 'wiki-search-overlay';
        overlay.innerHTML =
            '<div class="wiki-search-panel" role="dialog" aria-modal="true" aria-label="搜索全站">' +
            '<div class="wiki-search-head"><input type="search" id="wikiSearchInput" ' +
            'placeholder="搜索套装、装备、派系、人物、剧情…" autocomplete="off">' +
            '<button type="button" class="wiki-search-close" aria-label="关闭">×</button></div>' +
            '<div class="wiki-search-results" id="wikiSearchResults">' +
            '<div class="wiki-search-hint">支持装备、派系、人物与剧情关键词，多个关键词用空格分隔</div></div>' +
            '<div class="wiki-search-foot">Ctrl+K 或 / 打开 · Esc 关闭 · 全站内容检索</div>' +
            '</div>';
        document.body.appendChild(overlay);

        var input = overlay.querySelector('#wikiSearchInput');
        var results = overlay.querySelector('#wikiSearchResults');

        function close() { overlay.classList.remove('open'); document.body.style.overflow = ''; }
        function open() {
            overlay.classList.add('open');
            document.body.style.overflow = 'hidden';
            input.value = '';
            render('');
            setTimeout(function () { input.focus(); }, 0);
        }
        function render(query) {
            var q = normalize(query);
            if (!codexReady || !pagesReady) {
                results.innerHTML = '<div class="wiki-search-hint">正在载入全站索引…</div>';
                if (!loadingStarted) {
                    loadingStarted = true;
                    ensureIndexes().then(function () {
                        if (overlay.classList.contains('open')) render(input.value);
                    });
                }
                return;
            }
            if (!q) {
                results.innerHTML = '<div class="wiki-search-hint">输入关键词开始搜索，例如「蛇王」「琼」「王朝」「虚空」</div>';
                return;
            }
            var terms = q.split(' ').filter(Boolean);
            var pages = pageIndex.map(function (item) {
                return { item: item, score: score(item, q, terms) };
            }).filter(function (entry) { return entry.score >= 0; })
                .sort(function (a, b) { return a.score - b.score; })
                .slice(0, 12);
            var codex = codexIndex.map(function (item) {
                return { item: item, score: score(item, q, terms) };
            }).filter(function (entry) { return entry.score >= 0; })
                .sort(function (a, b) { return a.score - b.score; })
                .slice(0, 30);

            if (!pages.length && !codex.length) {
                results.innerHTML = '<div class="wiki-search-empty">没有找到匹配内容，换个关键词试试</div>';
                return;
            }

            var html = '';
            if (pages.length) {
                html += '<div class="wiki-search-group"><div class="wiki-search-group-title">资料 <small>' +
                    pages.length + '</small></div>';
                html += pages.map(function (entry) {
                    var item = entry.item;
                    return '<a class="wiki-search-item" href="' + esc(item.url) + '">' +
                        '<span class="wiki-search-icon" data-type="' + esc(item.type) + '">' +
                        esc(TYPE_LABEL[item.type] || '页面') + '</span>' +
                        '<span class="wiki-search-item-main"><strong>' + esc(item.title) + '</strong>' +
                        (item.desc ? '<small>' + esc(item.desc) + '</small>' : '') +
                        '</span></a>';
                }).join('');
                html += '</div>';
            }
            if (codex.length) {
                html += '<div class="wiki-search-group"><div class="wiki-search-group-title">图鉴装备 <small>' +
                    codex.length + '</small></div>';
                html += codex.map(function (entry) {
                    var item = entry.item;
                    var pieces = matchedPieces(item, terms);
                    var subtitle = item.subtitle + (pieces.length ? ' · 匹配 ' + pieces.join(' / ') : '');
                    return '<a class="wiki-search-item" href="' + esc(item.url) + '">' +
                        (item.image ? '<img src="' + esc(item.image) + '" alt="" loading="lazy">' : '<img alt="">') +
                        '<span class="wiki-search-item-main"><strong>' + esc(item.title) + '</strong>' +
                        '<small>' + esc(subtitle) + '</small></span>' +
                        '<span class="rarity-badge" data-rarity="' + esc(item.rarity) + '">' +
                        esc(window.SF3Codex ? window.SF3Codex.rarityName(item.rarity) : item.rarity) +
                        '</span></a>';
                }).join('');
                html += '</div>';
            }
            if (codex.length >= 30) {
                html += '<div class="wiki-search-foot">图鉴仅显示前 30 条结果，可补充关键词缩小范围</div>';
            }
            results.innerHTML = html;
        }

        btn.addEventListener('click', open);
        document.querySelectorAll('[data-open-search]').forEach(function (trigger) {
            trigger.addEventListener('click', function (e) {
                e.preventDefault();
                open();
            });
        });
        overlay.querySelector('.wiki-search-close').addEventListener('click', close);
        overlay.addEventListener('click', function (e) { if (e.target === overlay) close(); });
        input.addEventListener('input', function () { render(input.value); });
        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && overlay.classList.contains('open')) { close(); return; }
            var typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault(); open(); return;
            }
            if (e.key === '/' && !typing && !overlay.classList.contains('open')) {
                e.preventDefault(); open();
            }
        });
        return { open: open };
    }

    function init() {
        var ui = ensureUi();
        if (ui) window.SF3OpenSearch = ui.open;
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();