// 图鉴分类页：按派系 / 稀有度筛选装备（套装页使用表格罗列）
(function () {
    'use strict';

    document.addEventListener('DOMContentLoaded', function () {
        const type = document.body.getAttribute('data-codex-type');
        const factionSelect = document.getElementById('factionFilter');
        const raritySelect = document.getElementById('rarityFilter');
        const searchInput = document.getElementById('codexSearch');
        const countEl = document.getElementById('codexCount');
        const list = document.getElementById('codexList');
        if (!list) return;

        // 支持从全站搜索跳转：codex_sets.html?q=关键词
        const initialQuery = new URLSearchParams(window.location.search).get('q');
        if (initialQuery && searchInput) searchInput.value = initialQuery;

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
            return ({ common: '普通', rare: '稀有', epic: '史诗', legendary: '传奇', special: '独特' })[key] || key;
        }

        function factionIcon(key) {
            return ({ legion: 'images/Legion.png', dynasty: 'images/Dynasty.png', herald: 'images/Heralds.png' })[key] || '';
        }

        function rarityBadge(set) {
            return '<span class="rarity-badge" data-rarity="' + escapeHtml(set.rarity) + '">' +
                escapeHtml(rarityName(set.rarity)) + '</span>';
        }

        function favButton(set) {
            if (!window.SF3Fav || !set.link) return '';
            const key = set.link;
            const on = window.SF3Fav.has(key);
            return '<button type="button" class="fav-btn fav-mini' + (on ? ' is-active' : '') +
                '" data-fav="' + escapeHtml(key) + '" aria-pressed="' + on + '">' +
                (on ? '★' : '☆') + '</button>';
        }

        function bindFavButtons() {
            list.querySelectorAll('[data-fav]').forEach(function (btn) {
                btn.addEventListener('click', function (e) {
                    e.preventDefault();
                    e.stopPropagation();
                    const on = window.SF3Fav.toggle(btn.getAttribute('data-fav'));
                    btn.classList.toggle('is-active', on);
                    btn.setAttribute('aria-pressed', String(on));
                    btn.textContent = on ? '★' : '☆';
                });
            });
        }

        function matchesQuery(set, terms) {
            if (!terms.length) return true;
            const text = [set.name, set.bonus, factionName(set.faction), rarityName(set.rarity),
                (set.armor && set.armor.name), (set.weapon && set.weapon.name),
                (set.helmet && set.helmet.name), (set.ranged && set.ranged.name)]
                .filter(Boolean).join(' ').toLowerCase();
            return terms.every(function (t) { return text.indexOf(t) !== -1; });
        }

        let carouselIndex = 0;

        function pieceCell(piece, hasSetIcon) {
            if (!piece || !piece.image) return '<td class="td_center">—</td>';
            const variants = (piece.variants || []).filter(Boolean);
            const canSwipe = hasSetIcon && variants.length > 0;
            if (!canSwipe) {
                return '<td class="td_center">' +
                    '<div class="cell-media"><img src="' + escapeHtml(piece.image) +
                    '" alt="' + escapeHtml(piece.name) + '" class="responsive-img3" loading="lazy"></div>' +
                    '<span class="span_size">' + escapeHtml(piece.name) + '</span></td>';
            }
            const images = [{ name: piece.name, image: piece.image }].concat(variants);
            const slides = images.map(function (item, i) {
                return '<img class="carousel-img' + (i === 0 ? ' active' : '') + '" src="' +
                    escapeHtml(item.image) + '" alt="' + escapeHtml(item.name) + '" loading="lazy">';
            }).join('');
            const dots = images.map(function (_, i) {
                return '<button type="button" class="carousel-dot' + (i === 0 ? ' active' : '') +
                    '" data-index="' + i + '" aria-label="第' + (i + 1) + '张"></button>';
            }).join('');
            const id = 'carousel-wrap-' + (carouselIndex++);
            return '<td class="td_center"><div class="carousel-wrap" id="' + id + '">' +
                '<div class="cell-media"><div class="img-carousel"><div class="carousel-track">' +
                slides + '</div></div></div>' +
                '<span class="span_size carousel-name">' + escapeHtml(piece.name) + '</span>' +
                '<div class="carousel-dots">' + dots + '</div>' +
                '</div></td>';
        }

        function initCarousels() {
            list.querySelectorAll('.carousel-wrap').forEach(function (wrap) {
                const carousel = wrap.querySelector('.img-carousel');
                const track = wrap.querySelector('.carousel-track');
                const slides = Array.from(track.querySelectorAll('img'));
                const nameEl = wrap.querySelector('.carousel-name');
                const dots = Array.from(wrap.querySelectorAll('.carousel-dot'));
                const names = slides.map(function (img) { return img.getAttribute('alt') || ''; });
                let current = 0;
                function go(index) {
                    current = (index + slides.length) % slides.length;
                    track.style.transform = 'translateX(-' + (current * 100) + '%)';
                    nameEl.textContent = names[current];
                    dots.forEach(function (dot, i) { dot.classList.toggle('active', i === current); });
                }
                dots.forEach(function (dot, i) {
                    dot.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
                    dot.addEventListener('click', function () { go(i); });
                });
                let startX = null;
                track.addEventListener('pointerdown', function (e) {
                    startX = e.clientX;
                    track.setPointerCapture(e.pointerId);
                });
                track.addEventListener('pointerup', function (e) {
                    if (startX === null) return;
                    const dx = e.clientX - startX;
                    if (Math.abs(dx) > 20) go(current + (dx < 0 ? 1 : -1));
                    startX = null;
                });
                track.addEventListener('pointercancel', function () { startX = null; });
            });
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
            carouselIndex = 0;
            let html = '<div class="set-table-wrapper"><table class="set-table">' +
                '<tr><th>套装图标</th><th>加成</th><th>近战武器</th><th>盔甲</th><th>头盔</th><th>远程武器</th></tr>';
            rows.filter(function (set) { return !set.standalone; }).forEach(function (set) {
                const fallback = !set.image && !set.placeholder && factionIcon(set.faction);
                let iconCell = '';
                if (set.placeholder) {
                    iconCell = '<div class="cell-media"></div><span class="span_size"></span>';
                } else if (set.image) {
                    const name = set.link
                        ? '<a href="' + escapeHtml(set.link) + '"><span class="span_size">' + escapeHtml(set.name) + '</span></a>'
                        : '<span class="span_size">' + escapeHtml(set.name) + '</span>';
                    iconCell = '<div class="cell-media"><img src="' + escapeHtml(set.image) +
                        '" alt="' + escapeHtml(set.name) + '" class="responsive-img4" loading="lazy"></div>' + name +
                        rarityBadge(set) + favButton(set);
                } else if (fallback) {
                    iconCell = '<div class="cell-media"><img src="' + escapeHtml(fallback) +
                        '" alt="' + escapeHtml(factionName(set.faction)) + '" class="set-icon-fallback"></div>';
                }
                html += '<tr>' +
                    '<td class="td_center set-icon-cell">' + iconCell + '</td>' +
                    '<td class="td_center2"><p class="p_size">' + escapeHtml(set.bonus || '—') + '</p></td>' +
                    pieceCell(set.weapon, !!set.image) + pieceCell(set.armor, !!set.image) +
                    pieceCell(set.helmet, !!set.image) + pieceCell(set.ranged, !!set.image) +
                    '</tr>';
            });
            html += '</table></div>';
            list.innerHTML = html;
            initCarousels();
        }

        function renderGrid(rows) {
            list.innerHTML = '';
            function addCard(name, image, set) {
                list.innerHTML += '<div class="codex-card">' +
                    '<img src="' + escapeHtml(image) + '" alt="' + escapeHtml(name) + '" loading="lazy">' +
                    rarityBadge(set) +
                    '<div><h3>' + escapeHtml(name) + '</h3>' +
                    '<p class="muted">' + factionName(set.faction) + ' · ' + rarityName(set.rarity) + '</p></div></div>';
            }
            rows.forEach(function (set) {
                const piece = set[type];
                if (!piece || !piece.image) return;
                addCard(piece.name, piece.image, set);
                if ((type === 'armor' || type === 'weapon') && piece.variants && piece.variants.length) {
                    piece.variants.forEach(function (variant) {
                        const v = typeof variant === 'string' ? { name: piece.name, image: variant } : variant;
                        addCard(v.name || piece.name, v.image, set);
                    });
                }
            });
            if (!list.children.length) list.innerHTML = '<div class="codex-empty">该分类暂无数据</div>';
        }

        function emptyState() {
            list.innerHTML = '<div class="codex-empty">没有匹配的数据<br><br>' +
                '<button type="button" class="fav-btn" id="codexResetFilters">清空筛选条件</button></div>';
            const reset = document.getElementById('codexResetFilters');
            if (reset) reset.addEventListener('click', function () {
                if (factionSelect) factionSelect.value = 'all';
                if (raritySelect) raritySelect.value = 'all';
                if (searchInput) searchInput.value = '';
                render();
            });
        }

        function render() {
            const faction = factionSelect ? factionSelect.value : 'all';
            const rarity = raritySelect ? raritySelect.value : 'all';
            const terms = searchInput ? searchInput.value.trim().toLowerCase().split(/\s+/).filter(Boolean) : [];
            const rows = sortRows(sets.filter(function (set) {
                return (faction === 'all' || set.faction === faction) &&
                    (rarity === 'all' || set.rarity === rarity) &&
                    matchesQuery(set, terms);
            }));

            const visible = type === 'set' ? rows.filter(function (s) { return !s.standalone; }).length : rows.length;
            if (countEl) countEl.textContent = '共 ' + visible + ' 条结果';
            if (!rows.length) { emptyState(); return; }
            if (type === 'set') renderTable(rows);
            else renderGrid(rows);
            bindFavButtons();
        }

        if (factionSelect) factionSelect.addEventListener('change', render);
        if (raritySelect) raritySelect.addEventListener('change', render);
        if (searchInput) searchInput.addEventListener('input', render);
        render();
    });
})();
