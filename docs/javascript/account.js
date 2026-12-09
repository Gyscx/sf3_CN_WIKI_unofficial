// 账户设置：账户信息、昵称申请、我的帖子与投票
(function () {
    'use strict';

    document.addEventListener('DOMContentLoaded', function () {
        const token = localStorage.getItem('token');
        const email = localStorage.getItem('username');
        const role = localStorage.getItem('role');
        const modal = document.getElementById('loginModal');

        if (!token || !email) {
            localStorage.setItem('targetPage', 'account.html');
            if (modal) {
                modal.style.display = 'flex';
                modal.classList.add('active');
            }
            return;
        }

        const info = document.getElementById('accountInfo');
        const posts = document.getElementById('myPosts');
        const votes = document.getElementById('myVotes');
        const myPolls = document.getElementById('myPolls');
        const nicknameForm = document.getElementById('nicknameForm');
        const nicknameInput = document.getElementById('nicknameInput');
        const nicknameStatus = document.getElementById('nicknameStatus');

        function escapeHtml(value) {
            return String(value == null ? '' : value)
                .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;').replace(/'/g, '&#039;');
        }

        function friendlyError(error) {
            const message = String((error && error.message) || error || '');
            if (/does not exist|relation/i.test(message)) return '数据尚未初始化，请管理员先执行数据库配置 SQL。';
            if (/permission denied|row-level security|policy/i.test(message)) return '权限不足，请检查 Supabase 策略或退出后重新登录。';
            if (/jwt|invalid|expired|unauthorized/i.test(message)) return '登录状态已失效，请退出后重新登录。';
            return '暂时无法加载账户信息，请稍后再试。';
        }

        function formatDate(value) {
            if (!value) return '—';
            try { return new Date(value).toLocaleString(); } catch (e) { return String(value); }
        }

        async function authGetUser() {
            const base = String(window.SUPABASE_URL || '').replace(/\/+$/, '');
            const res = await fetch(base + '/auth/v1/user', {
                headers: {
                    'apikey': window.SUPABASE_ANON_KEY,
                    'Authorization': 'Bearer ' + token
                }
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.msg || data.message || '获取账户信息失败');
            return data;
        }

        function dbGet(table, query) {
            return window.SupabaseDB.request(table, { query: query });
        }

        async function load() {
            if (!window.SupabaseDB || !window.SupabaseDB.isConfigured()) {
                info.innerHTML = '<p class="error">尚未配置 Supabase</p>';
                return;
            }
            try {
                const user = await authGetUser();
                const uid = user.id;

                let nickname = '未设置';
                try {
                    const profiles = await dbGet('profiles', '?select=nickname&id=eq.' + encodeURIComponent(uid));
                    if (profiles.length && profiles[0].nickname) nickname = profiles[0].nickname;
                } catch (e) { /* 表可能尚未创建 */ }

                let pending = null;
                try {
                    const requests = await dbGet('nickname_requests',
                        '?select=requested_nickname,status&user_id=eq.' + encodeURIComponent(uid) +
                        '&order=created_at.desc&limit=1');
                    if (requests.length) pending = requests[0];
                } catch (e) { /* 表可能尚未创建 */ }

                info.innerHTML =
                    '<p><strong>邮箱：</strong>' + escapeHtml(user.email || email) + '</p>' +
                    '<p><strong>UID：</strong><code>' + escapeHtml(uid) + '</code></p>' +
                    '<p><strong>注册时间：</strong>' + escapeHtml(formatDate(user.created_at)) + '</p>' +
                    '<p><strong>最近登录：</strong>' + escapeHtml(formatDate(user.last_sign_in_at)) + '</p>' +
                    '<p><strong>当前昵称：</strong>' + escapeHtml(nickname) + '</p>' +
                    '<p><strong>权限：</strong>' + escapeHtml(role === 'admin' ? '管理员' : '普通用户') + '</p>' +
                    (pending ? '<p class="muted">昵称申请：' + escapeHtml(pending.requested_nickname) +
                        '（' + (pending.status === 'approved' ? '已通过' : pending.status === 'rejected' ? '已驳回' : '待审核') + '）</p>' : '');

                const myPosts = await dbGet('creative_posts',
                    '?select=id,content,status,created_at&author_id=eq.' + encodeURIComponent(uid) + '&order=created_at.desc');
                renderPosts(myPosts || []);

                const myVotes = await dbGet('votes',
                    '?select=poll_id,option_id,created_at&username=eq.' + encodeURIComponent(email));
                const polls = await dbGet('polls', '?select=id,title');
                renderVotes(myVotes || [], polls || []);

                if (myPolls && window.PollAPI) {
                    try {
                        renderMyPolls(await window.PollAPI.mine(email));
                    } catch (pollError) {
                        myPolls.innerHTML = '<li class="error">' + escapeHtml(friendlyError(pollError)) + '</li>';
                    }
                }
            } catch (error) {
                console.error('加载账户信息失败:', error);
                info.innerHTML = '<p class="error">' + escapeHtml(friendlyError(error)) + '</p>';
            }
        }

        function renderPosts(rows) {
            posts.innerHTML = '';
            if (!rows.length) { posts.innerHTML = '<li class="no-polls">暂无帖子</li>'; return; }
            rows.forEach(function (p) {
                const li = document.createElement('li');
                li.className = 'poll-item';
                li.innerHTML = '<div class="poll-item-content"><p>' +
                    (window.SF3Markdown ? window.SF3Markdown.render(p.content) : escapeHtml(p.content)) + '</p>' +
                    '<div class="muted">' + escapeHtml(formatDate(p.created_at)) + ' · ' +
                    escapeHtml(p.status === 'approved' ? '已发布' : p.status === 'rejected' ? '已驳回' : '待审核') +
                    '</div></div>';
                posts.appendChild(li);
            });
        }

        function renderMyPolls(rows) {
            if (!myPolls) return;
            myPolls.innerHTML = '';
            if (!rows.length) { myPolls.innerHTML = '<li class="no-polls">暂无发起的投票</li>'; return; }
            rows.forEach(function (poll) {
                const li = document.createElement('li');
                li.className = 'poll-item';
                const status = poll.status === 'approved' ? '已发布' :
                    poll.status === 'rejected' ? '已驳回' : '待审核';
                li.innerHTML = '<div class="poll-item-content"><a href="vote.html"><strong>' +
                    escapeHtml(poll.title) + '</strong></a>' +
                    '<div class="muted">' + escapeHtml(status) + ' · ' +
                    escapeHtml(formatDate(poll.createdAt)) + '</div></div>';
                myPolls.appendChild(li);
            });
        }

        function renderVotes(rows, polls) {
            votes.innerHTML = '';
            if (!rows.length) { votes.innerHTML = '<li class="no-polls">暂无投票记录</li>'; return; }
            const titles = {};
            polls.forEach(function (p) { titles[p.id] = p.title; });
            rows.forEach(function (v) {
                const li = document.createElement('li');
                li.className = 'poll-item';
                li.innerHTML = '<div class="poll-item-content"><strong>' +
                    escapeHtml(titles[v.poll_id] || ('投票 #' + v.poll_id)) + '</strong>' +
                    '<div class="muted">' + escapeHtml(formatDate(v.created_at || v.voted_at)) + '</div></div>';
                votes.appendChild(li);
            });
        }

        if (nicknameForm) {
            nicknameForm.addEventListener('submit', async function (e) {
                e.preventDefault();
                const nickname = nicknameInput.value.trim();
                if (!nickname) return;
                nicknameStatus.textContent = '提交中…';
                try {
                    await window.SupabaseDB.request('nickname_requests', {
                        method: 'POST',
                        body: { requested_nickname: nickname, email: email }
                    });
                    nicknameInput.value = '';
                    nicknameStatus.textContent = '已提交，等待管理员审核';
                    await load();
                } catch (error) {
                    nicknameStatus.textContent = '提交失败：' + error.message;
                }
            });
        }

        load();
    });
})();
