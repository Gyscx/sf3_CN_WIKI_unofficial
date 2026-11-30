// 图鉴分类页：按派系 / 稀有度筛选装备
(function () {
    'use strict';

    document.addEventListener('DOMContentLoaded', function () {
        const type = document.body.getAttribute('data-codex-type');
        const factionSelect = document.getElementById('factionFilter');
        const raritySelect = document.getElementById('rarityFilter');
        const list = document.getElementById('codexList');
        if (!list) return;

        const sets = window.CODEX_SETS || [];

        function escapeHtml(value) {
            return String(value == null ? '' : value)
                .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;').replace(/'/g, '&#039;');
        }

        function factionName(key) {
            return ({ legion: '军团', dynasty: '王朝', herald: '先锋' })[key] || key;
        }

        function rarityName(key) {
            return ({ common: '普通', rare: '稀有', epic: '史诗', legendary: '传奇', special: '特殊' })[key] || key;
        }

        function render() {
            const faction = factionSelect ? factionSelect.value : 'all';
            const rarity = raritySelect ? raritySelect.value : 'all';
            const rows = sets.filter(function (set) {
                return (faction === 'all' || set.faction === faction) &&
                    (rarity === 'all' || set.rarity === rarity);
            });

            list.innerHTML = '';
            if (!rows.length) {
                list.innerHTML = '<div class="codex-empty">该分类暂无数据</div>';
                return;
            }

            rows.forEach(function (set) {
                if (type === 'set') {
                    const title = set.link
                        ? '<a href="' + escapeHtml(set.link) + '">' + escapeHtml(set.name) + '</a>'
                        : escapeHtml(set.name);
                    list.innerHTML += '<div class="codex-card">' +
                        '<img src="' + escapeHtml(set.image) + '" alt="' + escapeHtml(set.name) + '">' +
                        '<div><h3>' + title + '</h3>' +
                        '<p class="muted">' + factionName(set.faction) + ' · ' + rarityName(set.rarity) + '</p>' +
                        '<p>' + escapeHtml(set.bonus) + '</p></div></div>';
                    return;
                }

                const piece = set[type];
                if (!piece) return;
                list.innerHTML += '<div class="codex-card">' +
                    '<img src="' + escapeHtml(piece.image) + '" alt="' + escapeHtml(piece.name) + '">' +
                    '<div><h3>' + escapeHtml(piece.name) + '</h3>' +
                    '<p class="muted">' + factionName(set.faction) + ' · ' + rarityName(set.rarity) +
                    ' · 来自「' + escapeHtml(set.name) + '」</p></div></div>';
            });
        }

        if (factionSelect) factionSelect.addEventListener('change', render);
        if (raritySelect) raritySelect.addEventListener('change', render);
        render();
    });
})();
