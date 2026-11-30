// 帖子内容轻量格式化：加粗 / 斜体 / 下划线 / 列表 / 链接
(function () {
    'use strict';

    function escapeHtml(value) {
        return String(value == null ? '' : value)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;').replace(/'/g, '&#039;');
    }

    function render(text) {
        let html = escapeHtml(text);
        html = html.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
            '<a href="$2" target="_blank" rel="noopener">$1</a>');
        html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
        html = html.replace(/__([^_]+)__/g, '<u>$1</u>');
        html = html.replace(/\*([^*]+)\*/g, '<em>$1</em>');
        html = html.replace(/(^|\n)- (.+)/g, function (match, prefix, item) {
            return prefix + '<div class="md-list-item">• ' + item + '</div>';
        });
        html = html.replace(/\n/g, '<br>');
        return html;
    }

    window.SF3Markdown = { render: render };
})();
