/* 我的收藏页：列出本机保存的套装收藏 */
(function () {
    'use strict';
    var C = window.SF3Codex;
    var box = document.getElementById('favList');
    if (!C || !box) return;

    function esc(v) {
        return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;')
            .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    function render() {
        if (!window.SF3Fav) return;
        var sets = C.sets().filter(function (s) {
            return s && s.link && window.SF3Fav.has(s.link);
        });
        if (!sets.length) {
            box.innerHTML = '<div class="codex-empty" style="grid-column:1/-1">还没有收藏任何套装。<br><br>' +
                '<a href="' + esc(new URL('codex_sets.html', C.root).href) + '">去图鉴看看 →</a></div>';
            return;
        }
        box.innerHTML = sets.map(function (s) {
            var img = s.image || (s.armor && s.armor.image) || '';
            return '<a class="fav-card" href="' + esc(C.setUrl(s)) + '">' +
                (img ? '<img src="' + esc(new URL(img, C.root).href) + '" alt="">' : '<img alt="">') +
                '<div><h3>' + esc(s.name) + '</h3><p>' + esc(C.factionName(s.faction)) + ' · ' +
                esc(C.rarityName(s.rarity)) + '</p><p>' + esc(s.bonus || '') + '</p></div></a>';
        }).join('');
    }

    C.ensureData().then(function () {
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', render);
        else render();
    });
    document.addEventListener('sf3:favorites-change', render);
})();
