// 深色 / 浅色主题切换
(function () {
    'use strict';

    const KEY = 'sf3_theme';

    // 根据主题切换 LOGO（深色 Logo.png / 浅色 Logo2.png）
    const scriptEl = document.querySelector('script[src*="theme.js"]');
    const scriptUrl = scriptEl ? scriptEl.src : window.location.href;
    const rootUrl = new URL(scriptEl ? '../' : './', scriptUrl);
    const logoUrls = {
        dark: new URL('images/Logo.png', rootUrl).href,
        light: new URL('images/Logo2.png', rootUrl).href
    };

    function storedTheme() {
        try {
            return localStorage.getItem(KEY) === 'light' ? 'light' : 'dark';
        } catch (e) {
            return 'dark';
        }
    }

    function apply(theme) {
        document.documentElement.setAttribute('data-theme', theme);
        document.querySelectorAll('.logo img').forEach(function (img) {
            img.src = logoUrls[theme];
        });
        const button = document.querySelector('.theme-toggle');
        if (button) {
            button.textContent = theme === 'dark' ? '☀' : '☾';
            button.setAttribute('aria-label', theme === 'dark' ? '切换到浅色模式' : '切换到深色模式');
            button.setAttribute('title', theme === 'dark' ? '切换到浅色模式' : '切换到深色模式');
        }
    }

    // 尽早应用，减少页面闪烁
    apply(storedTheme());

    function toggle() {
        const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
        apply(next);
        try {
            localStorage.setItem(KEY, next);
        } catch (e) {
            // 忽略存储不可用的情况
        }
    }

    window.SF3Theme = {
        toggle: toggle,
        current: function () { return document.documentElement.getAttribute('data-theme'); }
    };

    document.addEventListener('DOMContentLoaded', function () {
        const header = document.querySelector('header.top');
        if (!header || document.querySelector('.theme-toggle')) return;

        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'theme-toggle';
        button.addEventListener('click', toggle);

        const userInfo = header.querySelector('.user-info');
        if (userInfo) {
            header.insertBefore(button, userInfo);
        } else {
            header.appendChild(button);
        }
        apply(document.documentElement.getAttribute('data-theme'));
    });
})();
