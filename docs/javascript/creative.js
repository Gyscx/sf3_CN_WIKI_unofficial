// 创意广场：论坛风格列表、登录发帖（图片/1000 字）、筛选与分页、管理员审核
(function () {
    'use strict';

    document.addEventListener('DOMContentLoaded', function () {
        const token = localStorage.getItem('token');
        const username = localStorage.getItem('username');
        const role = localStorage.getItem('role');
        const modal = document.getElementById('loginModal');

        const list = document.getElementById('postList');
        const form = document.getElementById('postForm');
        const publishBtn = document.getElementById('openPublishBtn');
        const postLoginHint = document.getElementById('postLoginHint');
        const input = document.getElementById('postContent');
        const fileInput = document.getElementById('postImage');
        const statusText = document.getElementById('postStatus');
        const counter = document.getElementById('charCounter');
        const countText = document.getElementById('postCount');
        const pagination = document.getElementById('pagination');
        const tabs = document.getElementById('boardTabs');

        const PAGE_SIZE = 8;
        let allPosts = [];
        let nicknameMap = {};
        let filter = 'all';
        let page = 1;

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

        function statusBadge(status) {
            if (status === 'approved') return '<span class="thread-status approved">已发布</span>';
            if (status === 'rejected') return '<span class="thread-status rejected">已驳回</span>';
            return '<span class="thread-status pending">待审核</span>';
        }

        function formatDate(value) {
            if (!value) return '—';
            try {
                const d = new Date(value);
                const now = new Date();
                const diff = Math.floor((now - d) / 60000);
                if (diff < 1) return '刚刚';
                if (diff < 60) return diff + ' 分钟前';
                if (diff < 1440) return Math.floor(diff / 60) + ' 小时前';
                if (diff < 10080) return Math.floor(diff / 1440) + ' 天前';
                return d.toLocaleDateString();
            } catch (e) { return String(value); }
        }

        function displayName(email) {
            if (!email) return '匿名';
            return nicknameMap[email] ||
                (email === username && window.SF3DisplayName ? window.SF3DisplayName.cached(username) : '') ||
                email;
        }

        function filteredPosts() {
            return allPosts.filter(function (post) {
                if (filter === 'mine') return post.author_email === username;
                if (filter === 'pending') return post.status === 'pending' &&
                    (role === 'admin' || post.author_email === username);
                if (filter === 'approved') return post.status === 'approved';
                return post.status === 'approved' || post.author_email === username || role === 'admin';
            });
        }

        function splitTitle(content) {
            const firstLine = String(content || '').split('\n')[0].trim();
            const title = firstLine.length > 60 ? firstLine.slice(0, 60) + '…' : firstLine;
            const rest = String(content || '').slice(firstLine.length).trim();
            return { title: title || '无标题', preview: rest || String(content || '').slice(0, 120) };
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
                        query: '?select=id,author_email,content,image_url,category,status,created_at&order=created_at.desc'
                    })
                ];
                requests.push(window.SF3DisplayName && window.SF3DisplayName.map
                    ? window.SF3DisplayName.map() : Promise.resolve({}));
                const results = await Promise.all(requests);
                allPosts = results[0] || [];
                nicknameMap = results[1] || {};
                renderList();
            } catch (error) {
                console.error('加载帖子失败:', error);
                list.innerHTML = '<li class="error">' + escapeHtml(friendlyError(error)) + '</li>';
            }
        }

        function renderList() {
            const rows = filteredPosts();
            const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
            if (page > totalPages) page = totalPages;
            const pageRows = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

            countText.textContent = '共 ' + rows.length + ' 帖';
            list.innerHTML = '';
            if (!pageRows.length) {
                list.innerHTML = '<li class="thread-empty">暂无帖子</li>';
            } else {
                pageRows.forEach(function (post) { list.appendChild(buildThread(post)); });
            }
            renderPagination(totalPages);
        }

        function buildThread(post) {
            const author = displayName(post.author_email);
            const parts = splitTitle(post.content);
            const category = post.category || '创意';
            const li = document.createElement('li');
            li.className = 'thread-item';

            const image = post.image_url
                ? '<div class="thread-thumb"><img src="' + escapeHtml(post.image_url) + '" alt="帖子图片" loading="lazy"></div>'
                : '';
            const actions = (role === 'admin' && post.status === 'pending')
                ? '<div class="post-actions">' +
                  '<button type="button" data-action="approved" data-id="' + post.id + '">通过</button> ' +
                  '<button type="button" data-action="rejected" data-id="' + post.id + '">驳回</button>' +
                  '</div>'
                : '';

            li.innerHTML =
                '<div class="thread-avatar">' + escapeHtml(author.charAt(0).toUpperCase()) + '</div>' +
                '<div class="thread-main">' +
                    '<div class="thread-title-line">' +
                        '<span class="thread-tag">' + escapeHtml(category) + '</span>' +
                        '<button type="button" class="thread-title">' + escapeHtml(parts.title) + '</button>' +
                        statusBadge(post.status) +
                    '</div>' +
                    '<div class="thread-meta">' + escapeHtml(author) + ' · ' + escapeHtml(formatDate(post.created_at)) + '</div>' +
                    '<div class="thread-excerpt">' + escapeHtml(parts.preview) + '</div>' +
                    '<div class="thread-full" style="display:none">' + escapeHtml(post.content) + '</div>' +
                    image + actions +
                '</div>' +
                '<div class="thread-side">' +
                    '<div><span>字数</span><strong>' + String(post.content || '').length + '</strong></div>' +
                    '<div><span>状态</span><strong>' + (post.status === 'approved' ? '公开' : '审核中') + '</strong></div>' +
                '</div>' +
                '<div class="thread-author-avatar">' + escapeHtml(author.charAt(0).toUpperCase()) + '</div>';

            const titleBtn = li.querySelector('.thread-title');
            titleBtn.addEventListener('click', function () {
                const full = li.querySelector('.thread-full');
                const excerpt = li.querySelector('.thread-excerpt');
                const open = full.style.display === 'none';
                full.style.display = open ? '' : 'none';
                excerpt.style.display = open ? 'none' : '';
            });

            li.querySelectorAll('button[data-action]').forEach(function (button) {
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
            return li;
        }

        function renderPagination(totalPages) {
            pagination.innerHTML = '';
            if (totalPages <= 1) return;
            for (let i = 1; i <= totalPages; i++) {
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.textContent = String(i);
                if (i === page) btn.className = 'active';
                btn.addEventListener('click', function () { page = i; renderList(); });
                pagination.appendChild(btn);
            }
        }

        if (tabs) {
            tabs.querySelectorAll('button[data-filter]').forEach(function (button) {
                button.addEventListener('click', function () {
                    tabs.querySelectorAll('button').forEach(function (b) { b.classList.remove('active'); });
                    button.classList.add('active');
                    filter = button.getAttribute('data-filter');
                    page = 1;
                    renderList();
                });
            });
        }

        if (publishBtn) {
            publishBtn.addEventListener('click', function () {
                if (!token || !username) {
                    localStorage.setItem('targetPage', 'creative_plaza.html');
                    if (modal) {
                        modal.style.display = 'flex';
                        modal.classList.add('active');
                    }
                    return;
                }
                const show = form.style.display === 'none';
                form.style.display = show ? '' : 'none';
                if (show) input.focus();
            });
        }

        if (postLoginHint) {
            postLoginHint.textContent = token && username
                ? '点击右上角「发布主题」展开编辑框。'
                : '浏览不需要登录，登录后可发布主题。';
        }

        if (input) input.addEventListener('input', function () {
            counter.textContent = input.value.length + ' / 1000';
        });

        if (form) {
            form.addEventListener('submit', async function (e) {
                e.preventDefault();
                if (!token || !username) return;
                const content = input.value.trim();
                if (!content) return;
                if (content.length > 1000) {
                    statusText.textContent = '内容不能超过 1000 字';
                    return;
                }

                const submitBtn = form.querySelector('button[type="submit"]');
                submitBtn.disabled = true;
                statusText.textContent = '发布中…';
                try {
                    const file = fileInput && fileInput.files && fileInput.files[0];
                    const imageUrl = file ? await uploadImage(file) : null;
                    await window.SupabaseDB.request('creative_posts', {
                        method: 'POST',
                        body: {
                            author_email: username,
                            content: content,
                            category: document.getElementById('postCategory').value,
                            image_url: imageUrl,
                            status: 'pending'
                        }
                    });
                    input.value = '';
                    if (fileInput) fileInput.value = '';
                    counter.textContent = '0 / 1000';
                    statusText.textContent = '已提交，等待管理员审核';
                    form.style.display = 'none';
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
