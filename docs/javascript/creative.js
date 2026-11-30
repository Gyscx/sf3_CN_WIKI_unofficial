// 创意广场：公开浏览、登录发帖（支持图片）、管理员审核
(function () {
    'use strict';

    document.addEventListener('DOMContentLoaded', function () {
        const token = localStorage.getItem('token');
        const username = localStorage.getItem('username');
        const role = localStorage.getItem('role');

        const list = document.getElementById('postList');
        const form = document.getElementById('postForm');
        const formCard = document.getElementById('postFormCard');
        const input = document.getElementById('postContent');
        const fileInput = document.getElementById('postImage');
        const statusText = document.getElementById('postStatus');
        const counter = document.getElementById('charCounter');
        const loginHint = document.getElementById('postLoginHint');

        function escapeHtml(text) {
            return String(text == null ? '' : text)
                .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;').replace(/'/g, '&#039;');
        }

        function friendlyError(error) {
            const message = String((error && error.message) || error || '');
            if (/does not exist|relation/i.test(message)) return '数据尚未初始化，请管理员先执行数据库配置 SQL。';
            if (/permission denied|row-level security|policy/i.test(message)) return '权限不足，请检查 Supabase 策略或退出后重新登录。';
            if (/jwt|invalid|expired|unauthorized/i.test(message)) return '登录状态已失效，请退出后重新登录。';
            return '暂时无法加载帖子，请稍后再试。';
        }

        function statusLabel(status) {
            if (status === 'approved') return '<span class="tag">已发布</span>';
            if (status === 'rejected') return '<span class="tag">已驳回</span>';
            return '<span class="tag">待审核</span>';
        }

        function updateLoginState() {
            const loggedIn = !!(token && username);
            if (formCard) formCard.style.display = loggedIn ? '' : 'none';
            if (loginHint) {
                loginHint.textContent = loggedIn
                    ? '发布后需管理员审核才会公开显示。'
                    : '请登录后再发布帖子（浏览不需要登录）。';
            }
        }

        function updateCounter() {
            if (counter) counter.textContent = (input.value.length) + ' / 1000';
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

        async function loadPosts() {
            if (!window.SupabaseDB || !window.SupabaseDB.isConfigured()) {
                list.innerHTML = '<li class="error">尚未配置 Supabase，无法加载帖子</li>';
                return;
            }
            try {
                const requests = [
                    window.SupabaseDB.request('creative_posts', {
                        query: '?select=id,author_email,content,image_url,status,created_at&order=created_at.desc'
                    })
                ];
                requests.push(window.SF3DisplayName && window.SF3DisplayName.map
                    ? window.SF3DisplayName.map() : Promise.resolve({}));
                const results = await Promise.all(requests);
                render(results[0] || [], results[1] || {});
            } catch (error) {
                console.error('加载帖子失败:', error);
                list.innerHTML = '<li class="error">' + escapeHtml(friendlyError(error)) + '</li>';
            }
        }

        function render(rows, nicknameMap) {
            list.innerHTML = '';
            if (!rows.length) { list.innerHTML = '<li class="no-polls">暂无帖子</li>'; return; }

            rows.forEach(function (post) {
                const canSee = post.status === 'approved' ||
                    post.author_email === username || role === 'admin';
                if (!canSee) return;

                const author = (nicknameMap && nicknameMap[post.author_email]) ||
                    (post.author_email === username && window.SF3DisplayName
                        ? window.SF3DisplayName.cached(username) : '') ||
                    post.author_email;
                const li = document.createElement('li');
                li.className = 'poll-item creative-post';
                const image = post.image_url
                    ? '<div class="post-image"><img src="' + escapeHtml(post.image_url) + '" alt="帖子图片" loading="lazy"></div>'
                    : '';
                const actions = (role === 'admin' && post.status === 'pending')
                    ? '<div class="post-actions">' +
                      '<button type="button" data-action="approved" data-id="' + post.id + '">通过</button> ' +
                      '<button type="button" data-action="rejected" data-id="' + post.id + '">驳回</button>' +
                      '</div>'
                    : '';
                li.innerHTML = '<div class="poll-item-content">' +
                    '<div class="post-head"><span class="post-avatar">' + escapeHtml(String(author || '?').charAt(0).toUpperCase()) + '</span>' +
                    '<strong>' + escapeHtml(author) + '</strong> ' + statusLabel(post.status) + '</div>' +
                    '<p class="post-text">' + escapeHtml(post.content) + '</p>' + image +
                    '<div class="muted">' + escapeHtml(new Date(post.created_at).toLocaleString()) + '</div>' +
                    actions + '</div>';
                list.appendChild(li);
            });

            if (!list.children.length) list.innerHTML = '<li class="no-polls">暂无帖子</li>';

            list.querySelectorAll('button[data-action]').forEach(function (button) {
                button.addEventListener('click', async function () {
                    try {
                        await window.SupabaseDB.request('creative_posts', {
                            method: 'PATCH',
                            query: '?id=eq.' + button.getAttribute('data-id'),
                            body: { status: button.getAttribute('data-action') },
                            prefer: 'return=minimal'
                        });
                        await loadPosts();
                    } catch (error) {
                        alert('操作失败：' + error.message);
                    }
                });
            });
        }

        if (input) input.addEventListener('input', updateCounter);
        updateCounter();
        updateLoginState();

        if (form) {
            form.addEventListener('submit', async function (e) {
                e.preventDefault();
                if (!token || !username) {
                    statusText.textContent = '请先登录';
                    return;
                }
                const content = input.value.trim();
                if (!content) return;
                if (content.length > 1000) {
                    statusText.textContent = '内容不能超过 1000 字';
                    return;
                }

                const submitBtn = form.querySelector('.submit-btn');
                submitBtn.disabled = true;
                statusText.textContent = '发布中…';
                try {
                    let imageUrl = null;
                    const file = fileInput && fileInput.files && fileInput.files[0];
                    if (file) imageUrl = await uploadImage(file);

                    await window.SupabaseDB.request('creative_posts', {
                        method: 'POST',
                        body: {
                            author_email: username,
                            content: content,
                            image_url: imageUrl,
                            status: 'pending'
                        }
                    });
                    input.value = '';
                    if (fileInput) fileInput.value = '';
                    updateCounter();
                    statusText.textContent = '已提交，等待管理员审核';
                    await loadPosts();
                } catch (error) {
                    statusText.textContent = '发布失败：' + error.message;
                } finally {
                    submitBtn.disabled = false;
                }
            });
        }

        loadPosts();
    });
})();
