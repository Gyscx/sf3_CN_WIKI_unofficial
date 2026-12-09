// 管理员审核：审核交流广场帖子、玩家投票与昵称申请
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
        const polls = document.getElementById('pendingPolls');

        function escapeHtml(value) {
            return String(value == null ? '' : value)
                .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;').replace(/'/g, '&#039;');
        }

        function friendlyError(error) {
            const message = String((error && error.message) || error || '');
            if (/审核功能尚未启用|数据库升级/i.test(message)) return '投票审核未启用，请先执行 SUPABASE_AUTH_SETUP.md 中的投票升级 SQL。';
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

            const results = await Promise.allSettled([
                window.SupabaseDB.request('creative_posts', {
                    query: '?select=id,author_email,content,image_url,created_at&status=eq.pending&order=created_at.desc'
                }),
                window.SupabaseDB.request('nickname_requests', {
                    query: '?select=id,user_id,email,requested_nickname,created_at&status=eq.pending&order=created_at.desc'
                }),
                window.PollAPI ? window.PollAPI.pending() : Promise.resolve([])
            ]);

            if (results[0].status === 'fulfilled') renderPosts(results[0].value || []);
            else { posts.innerHTML = '<li class="error">' + escapeHtml(friendlyError(results[0].reason)) + '</li>'; }

            if (results[1].status === 'fulfilled') renderNicknames(results[1].value || []);
            else { nicknames.innerHTML = '<li class="error">' + escapeHtml(friendlyError(results[1].reason)) + '</li>'; }

            if (results[2].status === 'fulfilled') renderPolls(results[2].value || []);
            else { polls.innerHTML = '<li class="error">' + escapeHtml(friendlyError(results[2].reason)) + '</li>'; }
        }

        function renderPolls(rows) {
            if (!polls) return;
            polls.innerHTML = '';
            if (!rows.length) {
                polls.innerHTML = '<li class="no-polls">暂无待审核投票</li>';
                return;
            }
            rows.forEach(function (poll) {
                const li = document.createElement('li');
                li.className = 'poll-item';
                const options = (poll.options || []).map(function (option) {
                    return '<li>' + escapeHtml(option.text) + '</li>';
                }).join('');
                li.innerHTML = '<div class="poll-item-content">' +
                    '<div><strong>' + escapeHtml(poll.title) + '</strong></div>' +
                    (poll.description ? '<p class="muted">' + escapeHtml(poll.description) + '</p>' : '') +
                    '<ul class="review-poll-options">' + options + '</ul>' +
                    '<div class="muted">发起人：' + escapeHtml(poll.createdBy || '未知') + ' · ' +
                    escapeHtml(formatDate(poll.createdAt)) + '</div>' +
                    '<div class="post-actions">' +
                    '<button type="button" data-type="poll" data-id="' + poll.id + '" data-status="approved">通过</button>' +
                    '<button type="button" data-type="poll" data-id="' + poll.id + '" data-status="rejected">驳回</button>' +
                    '</div></div>';
                polls.appendChild(li);
            });
            bindPollButtons();
        }

        function bindPollButtons() {
            if (!polls) return;
            polls.querySelectorAll('button[data-type="poll"]').forEach(function (button) {
                button.addEventListener('click', async function () {
                    try {
                        await window.PollAPI.setStatus(button.getAttribute('data-id'), button.getAttribute('data-status'));
                        await load();
                    } catch (error) {
                        alert('操作失败：' + friendlyError(error));
                    }
                });
            });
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
