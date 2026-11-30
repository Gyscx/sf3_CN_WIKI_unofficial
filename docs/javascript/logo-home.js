// 点击顶部 LOGO 快速返回首页
(function () {
    'use strict';

    const scriptEl = document.querySelector('script[src*="logo-home.js"]');
    const scriptUrl = scriptEl ? scriptEl.src : window.location.href;
    const rootUrl = new URL(scriptEl ? '../' : './', scriptUrl);
    const homeUrl = new URL('index.html', rootUrl).href;

    document.addEventListener('DOMContentLoaded', function () {
        const logo = document.querySelector('.logo img');
        if (!logo) return;

        logo.style.cursor = 'pointer';
        logo.setAttribute('role', 'link');
        logo.setAttribute('tabindex', '0');
        logo.setAttribute('title', '返回首页');

        logo.addEventListener('click', function () {
            window.location.href = homeUrl;
        });

        logo.addEventListener('keydown', function (e) {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                window.location.href = homeUrl;
            }
        });
    });
})();
