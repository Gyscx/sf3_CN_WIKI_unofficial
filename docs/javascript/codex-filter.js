// 图鉴分类页：按派系 / 稀有度筛选装备（套装页使用表格罗列）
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

        function factionIcon(key) {
            return ({ legion: 'images/Legion.png', dynasty: 'images/Dynasty.png', herald: 'images/Heralds.png' })[key] || '';
        }

        function pieceCell(piece) {
            if (!piece || !piece.image) return '<td class="td_center">—</td>';
            return '<td class="td_center">' +
                '<img src="' + escapeHtml(piece.image) + '" alt="' + escapeHtml(piece.name) + '" class="responsive-img3"><br>' +
                '<span class="span_size">' + escapeHtml(piece.name) + '</span></td>';
        }

        function sortRows(rows) {
            const factionOrder = { legion: 0, dynasty: 1, herald: 2 };
            const rarityOrder = { common: 0, rare: 1, epic: 2, legendary: 3, special: 4 };
            return rows.slice().sort(function (a, b) {
                const f = (factionOrder[a.faction] == null ? 9 : factionOrder[a.faction]) -
                    (factionOrder[b.faction] == null ? 9 : factionOrder[b.faction]);
                if (f !== 0) return f;
                return (rarityOrder[a.rarity] == null ? 9 : rarityOrder[a.rarity]) -
                    (rarityOrder[b.rarity] == null ? 9 : rarityOrder[b.rarity]);
            });
        }

        function renderTable(rows) {
            let html = '<div class="set-table-wrapper"><table class="set-table">' +
                '<tr><th>套装图标</th><th>加成</th><th>近战武器</th><th>盔甲</th><th>头盔</th><th>远程武器</th></tr>';
            rows.forEach(function (set) {
                const fallback = !set.image && !set.placeholder && factionIcon(set.faction);
                let iconCell = '';
                if (set.placeholder) {
                    iconCell = '<span class="span_size"></span>';
                } else if (set.image) {
                    const name = set.link
                        ? '<a href="' + escapeHtml(set.link) + '"><span class="span_size">' + escapeHtml(set.name) + '</span></a>'
                        : '<span class="span_size">' + escapeHtml(set.name) + '</span>';
                    iconCell = '<img src="' + escapeHtml(set.image) + '" alt="' + escapeHtml(set.name) +
                        '" class="responsive-img4"><br>' + name;
                } else if (fallback) {
                    iconCell = '<img src="' + escapeHtml(fallback) + '" alt="' + escapeHtml(factionName(set.faction)) +
                        '" class="set-icon-fallback">';
                }
                html += '<tr>' +
                    '<td class="td_center set-icon-cell">' + iconCell + '</td>' +
                    '<td class="td_center2"><p class="p_size">' + escapeHtml(set.bonus || '—') + '</p></td>' +
                    pieceCell(set.weapon) + pieceCell(set.armor) + pieceCell(set.helmet) + pieceCell(set.ranged) +
                    '</tr>';
            });
            html += '</table></div>';
            list.innerHTML = html;
        }

        function renderGrid(rows) {
            list.innerHTML = '';
            rows.forEach(function (set) {
                const piece = set[type];
                if (!piece || !piece.image) return;
                list.innerHTML += '<div class="codex-card">' +
                    '<img src="' + escapeHtml(piece.image) + '" alt="' + escapeHtml(piece.name) + '">' +
                    '<div><h3>' + escapeHtml(piece.name) + '</h3>' +
                    '<p class="muted">' + factionName(set.faction) + ' · ' + rarityName(set.rarity) + '</p></div></div>';
            });
            if (!list.children.length) list.innerHTML = '<div class="codex-empty">该分类暂无数据</div>';
        }

        function render() {
            const faction = factionSelect ? factionSelect.value : 'all';
            const rarity = raritySelect ? raritySelect.value : 'all';
            const rows = sortRows(sets.filter(function (set) {
                return (faction === 'all' || set.faction === faction) &&
                    (rarity === 'all' || set.rarity === rarity);
            }));

            if (!rows.length) {
                list.innerHTML = '<div class="codex-empty">该分类暂无数据</div>';
                return;
            }
            if (type === 'set') renderTable(rows);
            else renderGrid(rows);
        }

        if (factionSelect) factionSelect.addEventListener('change', render);
        if (raritySelect) raritySelect.addEventListener('change', render);
        render();
    });
})();
