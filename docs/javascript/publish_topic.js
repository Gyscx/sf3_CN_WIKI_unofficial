// 发布主题独立页面：标题 + 正文（1000 字）+ 图片附件，提交后进入待审核
(function () {
    'use strict';

    document.addEventListener('DOMContentLoaded', function () {
        const token = localStorage.getItem('token');
        const username = localStorage.getItem('username');
        const modal = document.getElementById('loginModal');

        if (!token || !username) {
            localStorage.setItem('targetPage', 'publish_topic.html');
            if (modal) {
                modal.style.display = 'flex';
                modal.classList.add('active');
            }
            return;
        }

        const titleInput = document.getElementById('topicTitle');
        const contentInput = document.getElementById('topicContent');
        const imageInput = document.getElementById('topicImage');
        const attachBtn = document.getElementById('attachBtn');
        const fileName = document.getElementById('fileName');
        const counter = document.getElementById('charCounter');
        const submitBtn = document.getElementById('submitBtn');
        const statusText = document.getElementById('publishStatus');

        function updateCounter() {
            counter.textContent = contentInput.value.length + ' / 1000';
        }

        async function uploadImage(file) {
            const base = String(window.SUPABASE_URL || '').replace(/\/+$/, '');
            const originalExt = (file.name.split('.').pop() || 'png').replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
            const ext = originalExt || 'png';
            const name = Date.now() + '_' + Math.random().toString(36).slice(2, 8) + '.' + ext;
            const res = await fetch(base + '/storage/v1/object/creative-images/' + name, {
                method: 'POST',
                headers: {
                    'apikey': window.SUPABASE_ANON_KEY,
                    'Authorization': 'Bearer ' + token,
                    'Content-Type': file.type || 'application/octet-stream'
                },
                body: file
            });
            if (!res.ok) {
                let data = null;
                try { data = await res.json(); } catch (e) { /* 忽略 */ }
                throw new Error((data && data.message) || '图片上传失败');
            }
            return base + '/storage/v1/object/public/creative-images/' + name;
        }

        contentInput.addEventListener('input', updateCounter);
        updateCounter();

        function wrapSelection(before, after, placeholder) {
            const start = contentInput.selectionStart;
            const end = contentInput.selectionEnd;
            const selected = contentInput.value.slice(start, end) || placeholder;
            contentInput.value = contentInput.value.slice(0, start) + before + selected + after +
                contentInput.value.slice(end);
            const pos = start + before.length + selected.length;
            contentInput.focus();
            contentInput.setSelectionRange(pos, pos);
            updateCounter();
        }

        function prefixLines(prefix) {
            const start = contentInput.selectionStart;
            const end = contentInput.selectionEnd;
            const value = contentInput.value;
            const lineStart = value.lastIndexOf('\n', start - 1) + 1;
            const lineEnd = value.indexOf('\n', end) === -1 ? value.length : value.indexOf('\n', end);
            const block = value.slice(lineStart, lineEnd);
            const converted = block.split('\n').map(function (line) {
                return line.trim() ? prefix + line : line;
            }).join('\n');
            contentInput.value = value.slice(0, lineStart) + converted + value.slice(lineEnd);
            contentInput.focus();
            contentInput.setSelectionRange(lineStart, lineStart + converted.length);
            updateCounter();
        }

        document.querySelectorAll('.editor-toolbar button[data-format]').forEach(function (button) {
            button.addEventListener('click', function () {
                const format = button.getAttribute('data-format');
                if (format === 'bold') wrapSelection('**', '**', '加粗文字');
                else if (format === 'italic') wrapSelection('*', '*', '斜体文字');
                else if (format === 'underline') wrapSelection('__', '__', '下划线文字');
                else if (format === 'list') prefixLines('- ');
                else if (format === 'image') imageInput.click();
                else if (format === 'link') wrapSelection('[', '](https://)', '链接文字');
            });
        });

        if (attachBtn) {
            attachBtn.addEventListener('click', function () { imageInput.click(); });
        }
        if (imageInput) {
            imageInput.addEventListener('change', function () {
                fileName.textContent = imageInput.files.length ? imageInput.files[0].name : '';
            });
        }

        if (submitBtn) {
            submitBtn.addEventListener('click', async function () {
                const title = titleInput.value.trim();
                const body = contentInput.value.trim();
                if (!title) { statusText.textContent = '请输入标题'; titleInput.focus(); return; }
                if (!body) { statusText.textContent = '请输入帖子内容'; contentInput.focus(); return; }
                if (body.length > 1000) { statusText.textContent = '内容不能超过 1000 字'; return; }
                if (!window.SupabaseDB || !window.SupabaseDB.isConfigured()) {
                    statusText.textContent = '尚未配置 Supabase，无法发布';
                    return;
                }

                submitBtn.disabled = true;
                statusText.textContent = '发布中…';
                try {
                    const file = imageInput.files && imageInput.files[0];
                    const imageUrl = file ? await uploadImage(file) : null;
                    await window.SupabaseDB.request('creative_posts', {
                        method: 'POST',
                        body: {
                            author_email: username,
                            content: title + '\n' + body,
                            image_url: imageUrl,
                            status: 'pending'
                        }
                    });
                    statusText.textContent = '已提交，等待管理员审核';
                    setTimeout(function () {
                        window.location.href = 'creative_plaza.html';
                    }, 800);
                } catch (error) {
                    statusText.textContent = '发布失败：' + error.message;
                    submitBtn.disabled = false;
                }
            });
        }
    });
})();
