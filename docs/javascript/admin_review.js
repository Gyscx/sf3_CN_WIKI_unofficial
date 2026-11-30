// 管理员审核：审核创意广场帖子与昵称申请
(function () {
    'use strict';

    document.addEventListener('DOMContentLoaded', function () {
        const token = localStorage.getItem('token');
        const email = localStorage.getItem('username');
        const role = localStorage.getItem('role');
        const modal = document.getElementById('loginModal');
        const notice = document.getElementById('reviewNotice');

        if (!token || !email) {
            localStorage.setItem('targetPage', 'admin_review.html');
            if (modal) {
                modal.style.display = 'flex';
                modal.classList.add('active');
            }
            return;
        }
        if (role !== 'admin') {
            notice.textContent = '你没有管理员权限，无法访问审核页面。';
            return;
        }

        const posts = document.getElementById('pendingPosts');
        const nicknames = document.getElementById('pendingNicknames');

        function escapeHtml(value) {
            return String(value == null ? '' : value)
                .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;').replace(/'/g, '&#039;');
        }

        function friendlyError(error) {
            const message = String((error && error.message) || error || '');
            if (/does not exist|relation/i.test(message)) return '数据尚未初始化，请先执行数据库配置 SQL。';
            if (/permission denied|row-level security|policy/i.test(message)) return '权限不足，请检查 Supabase 策略或退出后重新登录。';
            if (/jwt|invalid|expired|unauthorized/i.test(message)) return '登录状态已失效，请退出后重新登录。';
            return '暂时无法加载审核内容，请稍后再试。';
        }

        function formatDate(value) {
            if (!value) return '—';
            try { return new Date(value).toLocaleString(); } catch (e) { return String(value); }
        }

        async function load() {
            if (!window.SupabaseDB || !window.SupabaseDB.isConfigured()) {
                notice.textContent = '尚未配置 Supabase，无法加载审核内容。';
                return;
            }
            try {
                const pendingPosts = await window.SupabaseDB.request('creative_posts', {
                    query: '?select=id,author_email,content,image_url,created_at&status=eq.pending&order=created_at.desc'
                });
                renderPosts(pendingPosts || []);

                const pendingNames = await window.SupabaseDB.request('nickname_requests', {
                    query: '?select=id,user_id,email,requested_nickname,created_at&status=eq.pending&order=created_at.desc'
                });
                renderNicknames(pendingNames || []);
            } catch (error) {
                console.error('加载审核内容失败:', error);
                notice.textContent = friendlyError(error);
            }
        }

        function renderPosts(rows) {
            posts.innerHTML = '';
            if (!rows.length) { posts.innerHTML = '<li class="no-polls">暂无待审核帖子</li>'; return; }
            rows.forEach(function (post) {
                const li = document.createElement('li');
                li.className = 'poll-item';
                const image = post.image_url
                    ? '<div class="post-image"><img src="' + escapeHtml(post.image_url) + '" alt="帖子图片"></div>'
                    : '';
                li.innerHTML = '<div class="poll-item-content">' +
                    '<div><strong>' + escapeHtml(post.author_email) + '</strong></div>' +
                    '<p>' + (window.SF3Markdown ? window.SF3Markdown.render(post.content) : escapeHtml(post.content)) + '</p>' + image +
                    '<div class="muted">' + escapeHtml(formatDate(post.created_at)) + '</div>' +
                    '<div class="post-actions">' +
                    '<button type="button" data-type="post" data-id="' + post.id + '" data-status="approved">通过</button>' +
                    '<button type="button" data-type="post" data-id="' + post.id + '" data-status="rejected">驳回</button>' +
                    '</div></div>';
                posts.appendChild(li);
            });
            bindPostButtons();
        }

        function bindPostButtons() {
            posts.querySelectorAll('button[data-type="post"]').forEach(function (button) {
                button.addEventListener('click', async function () {
                    try {
                        await window.SupabaseDB.request('creative_posts', {
                            method: 'PATCH',
                            query: '?id=eq.' + button.getAttribute('data-id'),
                            body: { status: button.getAttribute('data-status') },
                            prefer: 'return=minimal'
                        });
                        await load();
                    } catch (error) {
                        alert('操作失败：' + error.message);
                    }
                });
            });
        }

        function renderNicknames(rows) {
            nicknames.innerHTML = '';
            if (!rows.length) { nicknames.innerHTML = '<li class="no-polls">暂无待审核昵称</li>'; return; }
            rows.forEach(function (item) {
                const li = document.createElement('li');
                li.className = 'poll-item';
                li.innerHTML = '<div class="poll-item-content">' +
                    '<div><strong>' + escapeHtml(item.email) + '</strong> 申请昵称：' +
                    escapeHtml(item.requested_nickname) + '</div>' +
                    '<div class="muted">' + escapeHtml(formatDate(item.created_at)) + '</div>' +
                    '<div class="post-actions">' +
                    '<button type="button" data-type="nickname" data-id="' + item.id + '" ' +
                    'data-user="' + escapeHtml(item.user_id) + '" data-email="' + escapeHtml(item.email) + '" ' +
                    'data-name="' + escapeHtml(item.requested_nickname) + '" data-status="approved">通过</button>' +
                    '<button type="button" data-type="nickname" data-id="' + item.id + '" data-status="rejected">驳回</button>' +
                    '</div></div>';
                nicknames.appendChild(li);
            });
            bindNicknameButtons();
        }

        function bindNicknameButtons() {
            nicknames.querySelectorAll('button[data-type="nickname"]').forEach(function (button) {
                button.addEventListener('click', async function () {
                    const status = button.getAttribute('data-status');
                    try {
                        if (status === 'approved') {
                            await window.SupabaseDB.request('profiles', {
                                method: 'POST',
                                body: {
                                    id: button.getAttribute('data-user'),
                                    email: button.getAttribute('data-email'),
                                    nickname: button.getAttribute('data-name'),
                                    updated_at: new Date().toISOString()
                                },
                                prefer: 'resolution=merge-duplicates,return=minimal'
                            });
                        }
                        await window.SupabaseDB.request('nickname_requests', {
                            method: 'PATCH',
                            query: '?id=eq.' + button.getAttribute('data-id'),
                            body: { status: status },
                            prefer: 'return=minimal'
                        });
                        await load();
                    } catch (error) {
                        alert('操作失败：' + error.message);
                    }
                });
            });
        }

        load();
    });
})();
