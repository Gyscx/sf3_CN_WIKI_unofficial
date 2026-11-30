// 创意广场：登录检测、发帖、管理员审核
(function () {
    'use strict';

    document.addEventListener('DOMContentLoaded', function () {
        const token = localStorage.getItem('token');
        const username = localStorage.getItem('username');
        const role = localStorage.getItem('role');
        const modal = document.getElementById('loginModal');

        if (!token || !username) {
            localStorage.setItem('targetPage', 'creative_plaza.html');
            if (modal) {
                modal.style.display = 'flex';
                modal.classList.add('active');
            }
            return;
        }

        const list = document.getElementById('postList');
        const form = document.getElementById('postForm');
        const input = document.getElementById('postContent');
        const statusText = document.getElementById('postStatus');

        function escapeHtml(text) {
            return String(text || '')
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#039;');
        }

        function statusLabel(status) {
            if (status === 'approved') return '<span class="tag">已发布</span>';
            if (status === 'rejected') return '<span class="tag">已驳回</span>';
            return '<span class="tag">待审核</span>';
        }

        async function loadPosts() {
            if (!window.SupabaseDB || !window.SupabaseDB.isConfigured()) {
                list.innerHTML = '<li class="error">尚未配置 Supabase，无法加载帖子</li>';
                return;
            }
            try {
                const rows = await window.SupabaseDB.request('creative_posts', {
                    query: '?select=id,author_email,content,status,created_at&order=created_at.desc'
                });
                render(rows || []);
            } catch (error) {
                list.innerHTML = '<li class="error">加载失败：' + escapeHtml(error.message) + '</li>';
            }
        }

        function render(rows) {
            list.innerHTML = '';
            if (!rows.length) {
                list.innerHTML = '<li class="no-polls">暂无帖子</li>';
                return;
            }

            rows.forEach(function (post) {
                const li = document.createElement('li');
                li.className = 'poll-item';
                const canModerate = role === 'admin' && post.status === 'pending';
                const actions = canModerate
                    ? '<div class="post-actions">' +
                      '<button type="button" data-action="approved" data-id="' + post.id + '">通过</button> ' +
                      '<button type="button" data-action="rejected" data-id="' + post.id + '">驳回</button>' +
                      '</div>'
                    : '';
                const visibleStatus = (post.status === 'approved' || post.author_email === username || role === 'admin')
                    ? statusLabel(post.status)
                    : '';
                const time = post.created_at ? new Date(post.created_at).toLocaleString() : '';

                li.innerHTML = '<div class="poll-item-content">' +
                    '<div><strong>' + escapeHtml(post.author_email) + '</strong> ' + visibleStatus + '</div>' +
                    '<p>' + escapeHtml(post.content) + '</p>' +
                    '<div class="muted">' + escapeHtml(time) + '</div>' +
                    actions +
                    '</div>';
                list.appendChild(li);
            });

            list.querySelectorAll('button[data-action]').forEach(function (button) {
                button.addEventListener('click', async function () {
                    const nextStatus = button.getAttribute('data-action');
                    const id = button.getAttribute('data-id');
                    try {
                        await window.SupabaseDB.request('creative_posts', {
                            method: 'PATCH',
                            query: '?id=eq.' + id,
                            body: { status: nextStatus },
                            prefer: 'return=minimal'
                        });
                        await loadPosts();
                    } catch (error) {
                        alert('操作失败：' + error.message);
                    }
                });
            });
        }

        if (form) {
            form.addEventListener('submit', async function (e) {
                e.preventDefault();
                const content = input.value.trim();
                if (!content) return;

                if (!window.SupabaseDB || !window.SupabaseDB.isConfigured()) {
                    statusText.textContent = '尚未配置 Supabase，无法发布';
                    return;
                }

                const submitBtn = form.querySelector('.submit-btn');
                submitBtn.disabled = true;
                statusText.textContent = '提交中…';
                try {
                    await window.SupabaseDB.request('creative_posts', {
                        method: 'POST',
                        body: { author_email: username, content: content, status: 'pending' }
                    });
                    input.value = '';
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
