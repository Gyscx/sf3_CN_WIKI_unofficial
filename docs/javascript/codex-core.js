/*
 * 图鉴公共层：按需加载 CODEX_SETS，并提供统一的名称/路径工具。
 * 脚本位于 javascript/ 目录，root 指向站点根目录。
 */
(function () {
    'use strict';

    var scriptEl = document.querySelector('script[src*="codex-core.js"]');
    var scriptUrl = scriptEl ? scriptEl.src : window.location.href;
    var root = new URL(scriptEl ? '../' : './', scriptUrl);
    var loading = null;

    // 只有真正需要检索图鉴时才加载数据，避免拖慢普通页面
    function ensureData() {
        if (window.CODEX_SETS) return Promise.resolve();
        if (!loading) {
            loading = new Promise(function (resolve) {
                var s = document.createElement('script');
                s.src = new URL('javascript/codex-data.js', root).href;
                s.onload = function () { resolve(); };
                s.onerror = function () { resolve(); };
                document.head.appendChild(s);
            });
        }
        return loading;
    }

    function factionName(key) {
        return ({ legion: '军团', dynasty: '王朝', herald: '先锋' })[key] || key || '';
    }
    function rarityName(key) {
        return ({ common: '普通', rare: '稀有', epic: '史诗', legendary: '传奇', special: '独特' })[key] || key || '';
    }
    function setUrl(set) {
        if (!set || !set.link) return '';
        return new URL(set.link, root).href;
    }
    function pieces(set) {
        if (!set) return [];
        return ['armor', 'weapon', 'helmet', 'ranged'].map(function (k) { return set[k]; })
            .filter(Boolean).map(function (p) {
                if (Array.isArray(p.variants)) {
                    return [p.name].concat(p.variants.map(function (v) {
                        return typeof v === 'string' ? (v.split('/').pop().replace(/\.[a-z]+$/i, '') || '') : (v.name || '');
                    }));
                }
                return [p.name];
            }).reduce(function (a, b) { return a.concat(b); }, []).filter(Boolean);
    }

    window.SF3Codex = {
        root: root,
        ensureData: ensureData,
        sets: function () { return window.CODEX_SETS || []; },
        factionName: factionName,
        rarityName: rarityName,
        setUrl: setUrl,
        pieces: pieces
    };
})();
    document.addEventListener('DOMContentLoaded', function () {
        var modal = document.getElementById('loginModal');
        if (!modal) return;
        modal.addEventListener('click', function (e) {
            if (e.target === modal) {
                modal.classList.remove('active');
                modal.style.display = 'none';
            }
        });
        var closeBtn = modal.querySelector('.login-modal-close');
        if (closeBtn) {
            closeBtn.addEventListener('click', function () {
                modal.classList.remove('active');
                modal.style.display = 'none';
            });
        }
    });