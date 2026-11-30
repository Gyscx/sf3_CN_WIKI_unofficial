// 帖子详情：正文、图片与评论（登录后可评论）
(function () {
    'use strict';

    document.addEventListener('DOMContentLoaded', function () {
        const token = localStorage.getItem('token');
        const username = localStorage.getItem('username');
        const role = localStorage.getItem('role');
        const modal = document.getElementById('loginModal');

        const id = new URLSearchParams(window.location.search).get('id');
        const loading = document.getElementById('postLoading');
        const notFound = document.getElementById('postNotFound');
        const article = document.getElementById('postArticle');
        const commentsSection = document.getElementById('commentsSection');
        const commentList = document.getElementById('commentList');
        const commentCount = document.getElementById('commentCount');
        const commentInput = document.getElementById('commentInput');
        const commentSubmit = document.getElementById('commentSubmit');
        const commentStatus = document.getElementById('commentStatus');
        const composer = document.getElementById('commentComposer');
        const loginHint = document.getElementById('commentLoginHint');

        function escapeHtml(value) {
            return String(value == null ? '' : value)
                .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;').replace(/'/g, '&#039;');
        }

        function friendlyError(error) {
            const message = String((error && error.message) || error || '');
            if (/does not exist|relation/i.test(message)) return '数据尚未初始化，请先执行数据库配置 SQL。';
            if (/permission denied|row-level security|policy/i.test(message)) return '权限不足，请检查 Supabase 策略或退出后重新登录。';
            return '暂时无法加载，请稍后再试。';
        }

        function formatDate(value) {
            if (!value) return '—';
            try { return new Date(value).toLocaleString(); } catch (e) { return String(value); }
        }

        function displayName(email, map) {
            if (!email) return '匿名';
            return (map && map[email]) ||
                (email === username && window.SF3DisplayName ? window.SF3DisplayName.cached(username) : '') ||
                email;
        }

        function openLogin() {
            localStorage.setItem('targetPage', location.href);
            if (modal) {
                modal.style.display = 'flex';
                modal.classList.add('active');
            }
        }

        function updateCommentAuth() {
            const loggedIn = !!(token && username);
            composer.style.display = loggedIn ? '' : 'none';
            loginHint.style.display = loggedIn ? 'none' : '';
        }

        async function loadComments(map) {
            try {
                const rows = await window.SupabaseDB.request('creative_comments', {
                    query: '?select=id,author_email,content,created_at&post_id=eq.' + encodeURIComponent(id) +
                        '&order=created_at.asc'
                });
                renderComments(rows || [], map);
            } catch (error) {
                commentList.innerHTML = '<div class="muted">' + escapeHtml(friendlyError(error)) + '</div>';
            }
        }

        function renderComments(rows, map) {
            commentCount.textContent = '（' + rows.length + '）';
            commentList.innerHTML = '';
            if (!rows.length) {
                commentList.innerHTML = '<div class="comment-empty">暂无评论，来发表第一条吧。</div>';
                return;
            }
            rows.forEach(function (comment) {
                const author = displayName(comment.author_email, map);
                const canDelete = role === 'admin' || comment.author_email === username;
                const item = document.createElement('div');
                item.className = 'comment-item';
                item.innerHTML =
                    '<div class="comment-avatar">' + escapeHtml(author.charAt(0).toUpperCase()) + '</div>' +
                    '<div class="comment-main">' +
                        '<div class="comment-meta"><strong>' + escapeHtml(author) + '</strong>' +
                        '<span class="muted">' + escapeHtml(formatDate(comment.created_at)) + '</span></div>' +
                        '<div class="comment-text">' + escapeHtml(comment.content) + '</div>' +
                    '</div>' +
                    (canDelete ? '<button type="button" class="comment-delete" data-id="' + comment.id + '">删除</button>' : '');
                commentList.appendChild(item);
            });

            commentList.querySelectorAll('.comment-delete').forEach(function (button) {
                button.addEventListener('click', async function () {
                    if (!confirm('确定删除这条评论吗？')) return;
                    try {
                        await window.SupabaseDB.request('creative_comments', {
                            method: 'DELETE',
                            query: '?id=eq.' + button.getAttribute('data-id'),
                            prefer: 'return=minimal'
                        });
                        await loadComments(map);
                    } catch (error) {
                        alert('删除失败：' + error.message);
                    }
                });
            });
        }

        async function load() {
            if (!id || !window.SupabaseDB || !window.SupabaseDB.isConfigured()) {
                loading.style.display = 'none';
                notFound.style.display = '';
                notFound.textContent = '参数错误或尚未配置 Supabase';
                return;
            }
            try {
                const results = await Promise.all([
                    window.SupabaseDB.request('creative_posts', {
                        query: '?select=id,author_email,content,image_url,category,status,created_at&id=eq.' + encodeURIComponent(id)
                    }),
                    window.SF3DisplayName && window.SF3DisplayName.map
                        ? window.SF3DisplayName.map() : Promise.resolve({})
                ]);
                const rows = results[0] || [];
                const map = results[1] || {};
                loading.style.display = 'none';

                if (!rows.length) {
                    notFound.style.display = '';
                    return;
                }
                const post = rows[0];
                const author = displayName(post.author_email, map);
                const lines = String(post.content || '').split('\n');
                const title = lines[0] || '无标题';
                const body = lines.slice(1).join('\n');

                document.title = title + ' | Shadow Fight 3 中文 Wiki';
                document.getElementById('postAvatar').textContent = author.charAt(0).toUpperCase();
                document.getElementById('postTitle').textContent = title;
                document.getElementById('postMeta').textContent =
                    author + ' · ' + (post.category || '创意') + ' · ' + formatDate(post.created_at) +
                    (post.status === 'approved' ? '' : ' · 待审核');
                document.getElementById('postBody').innerHTML = window.SF3Markdown
                    ? window.SF3Markdown.render(body) : escapeHtml(body);

                if (post.image_url) {
                    document.getElementById('postImageWrap').innerHTML =
                        '<img class="post-detail-image" src="' + escapeHtml(post.image_url) + '" alt="帖子图片">';
                }

                article.style.display = '';
                commentsSection.style.display = '';
                updateCommentAuth();
                await loadComments(map);
            } catch (error) {
                console.error('加载帖子失败:', error);
                loading.style.display = 'none';
                notFound.style.display = '';
                notFound.textContent = friendlyError(error);
            }
        }

        if (commentSubmit) {
            commentSubmit.addEventListener('click', async function () {
                if (!token || !username) { openLogin(); return; }
                const content = commentInput.value.trim();
                if (!content) return;
                commentSubmit.disabled = true;
                commentStatus.textContent = '发表中…';
                try {
                    await window.SupabaseDB.request('creative_comments', {
                        method: 'POST',
                        body: {
                            post_id: Number(id),
                            author_email: username,
                            content: content
                        }
                    });
                    commentInput.value = '';
                    commentStatus.textContent = '评论成功';
                    await loadComments(await (window.SF3DisplayName && window.SF3DisplayName.map
                        ? window.SF3DisplayName.map() : Promise.resolve({})));
                } catch (error) {
                    commentStatus.textContent = '评论失败：' + error.message;
                } finally {
                    commentSubmit.disabled = false;
                }
            });
        }

        const loginBtn = document.getElementById('commentLoginBtn');
        if (loginBtn) loginBtn.addEventListener('click', openLogin);

        load();
    });
})();
