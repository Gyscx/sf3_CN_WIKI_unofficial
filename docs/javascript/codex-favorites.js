/*
 * 轻量个人化：图鉴收藏（本机浏览器保存，登录后按账号区分）
 * 同时为套装详情页补充“收藏 / 延伸阅读”区块。
 */
(function () {
    'use strict';

    var C = window.SF3Codex || {};
    var root = C.root || new URL('../', document.querySelector('script[src*="codex-favorites.js"]').src);

    function storeKey() {
        var user = localStorage.getItem('username');
        return user ? 'sf3_favorites_' + user : 'sf3_favorites_guest';
    }
    function read() {
        try {
            var raw = localStorage.getItem(storeKey());
            var arr = raw ? JSON.parse(raw) : [];
            return Array.isArray(arr) ? arr : [];
        } catch (e) { return []; }
    }
    function write(list) {
        localStorage.setItem(storeKey(), JSON.stringify(list));
        document.dispatchEvent(new CustomEvent('sf3:favorites-change', { detail: list }));
        window.dispatchEvent(new Event('storage'));
    }
    var Fav = {
        list: read,
        has: function (id) { return read().indexOf(String(id)) !== -1; },
        toggle: function (id) {
            var list = read(), key = String(id), i = list.indexOf(key);
            if (i === -1) list.push(key); else list.splice(i, 1);
            write(list);
            return i === -1;
        },
        remove: function (id) {
            var list = read().filter(function (x) { return String(x) !== String(id); });
            write(list);
        }
    };
    window.SF3Fav = Fav;

    function findCurrentSet() {
        var file = decodeURIComponent(location.pathname.split('/').pop());
        var sets = C.sets ? C.sets() : [];
        return sets.find(function (s) {
            return s.link && s.link.split('/').pop() === file;
        }) || null;
    }

    function enhanceDetail() {
        var main = document.querySelector('main.container') || document.querySelector('main');
        var h1 = main && main.querySelector('h1');
        if (!main || !h1) return;
        var set = findCurrentSet();
        if (!set) return;

        var tools = document.createElement('div');
        tools.className = 'detail-tools';
        var key = set.link;
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'fav-btn';
        function paint() {
            var on = Fav.has(key);
            btn.classList.toggle('is-active', on);
            btn.setAttribute('aria-pressed', String(on));
            btn.textContent = on ? '★ 已收藏' : '☆ 收藏该套装';
        }
        btn.addEventListener('click', function () { Fav.toggle(key); paint(); });
        paint();
        tools.appendChild(btn);
        var link = document.createElement('a');
        link.className = 'muted';
        link.href = new URL('favorites.html', root).href;
        link.textContent = '我的收藏';
        tools.appendChild(link);
        h1.parentNode.insertBefore(tools, h1.nextSibling);

        var box = document.createElement('details');
        box.className = 'related-guides';
        box.innerHTML = '<summary>延伸阅读</summary><div class="related-links">' +
            '<a href="' + new URL('factions.html', root).href + '">派系资料</a>' +
            '<a href="' + new URL('story.html', root).href + '">剧情解析</a>' +
            '<a href="' + new URL('characters.html', root).href + '">人物资料</a>' +
            '<a href="' + new URL('codex_sets.html', root).href + '">返回套装图鉴</a>' +
            '<a href="' + new URL('message_board.html', root).href + '">留言板分享心得</a>' +
            '</div>';
        main.appendChild(box);
    }

    function ready(fn) {
        if (!C.ensureData) return;
        C.ensureData().then(function () {
            if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn);
            else fn();
        });
    }

    ready(enhanceDetail);
})();
