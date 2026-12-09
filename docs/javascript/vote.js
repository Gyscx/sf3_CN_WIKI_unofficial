// 页面加载时检查登录状态
document.addEventListener('DOMContentLoaded', function () {
    initializeData();
    const username = localStorage.getItem("username");
    showUserInfo(username);
    initializePage();
});

// 添加数据初始化函数
function initializeData() {
    const storedPolls = localStorage.getItem('shadowFightPolls');
    if (!storedPolls) {
        // 如果没有数据，初始化默认投票
        const defaultPolls = [
            {
                id: 1,
                title: "你最喜欢的派系是？",
                description: "选择你最喜爱的Shadow Fight 3派系",
                options: [
                    { id: 1, text: "军团 (Legion)" },
                    { id: 2, text: "王朝 (Dynasty)" },
                    { id: 3, text: "先锋 (Heralds)" }
                ],
                votes: [],
                createdAt: new Date().toISOString(),
                createdBy: "admin",
                status: "approved"
            },
            {
                id: 2,
                title: "你最喜欢的暗影形态是？",
                description: "选择你最强大的暗影形态",
                options: [
                    { id: 4, text: "军团暗影形态" },
                    { id: 5, text: "王朝暗影形态" },
                    { id: 6, text: "先锋暗影形态" }
                ],
                votes: [],
                createdAt: new Date().toISOString(),
                createdBy: "admin",
                status: "approved"
            }
        ];
        localStorage.setItem('shadowFightPolls', JSON.stringify(defaultPolls));
        console.log("初始化默认投票数据完成");
    }
}

// 用户信息由 header-avatar.js 统一渲染（右上角只显示头像）
function showUserInfo(username) {
    if (typeof window.refreshHeaderAuth === 'function') {
        window.refreshHeaderAuth();
    }
}

// 退出登录（入口在头像菜单中）
function logout() {
    if (typeof window.siteLogout === 'function') {
        window.siteLogout();
    } else {
        localStorage.removeItem("token");
        localStorage.removeItem("username");
        localStorage.removeItem("role");
    }
    window.location.href = "index.html";
}

function initializePage() {
    const token = localStorage.getItem("token");
    const role = localStorage.getItem("role");
    const username = localStorage.getItem("username");

    console.log("权限检查详情:", {
        token: !!token,
        username: username,
        role: role,
        isAdmin: role === "admin",
        allConditions: role === "admin" && token && username
    });

    // 显示管理员直达入口
    if (role === "admin" && token && username) {
        document.getElementById("adminLink").innerHTML =
            '<a href="admin.html" class="admin-link">管理员：直接创建投票</a>';
    } else {
        document.getElementById("adminLink").innerHTML = '';
    }

    setupCreateForm();
    loadPolls();
}

function setupCreateForm() {
    const form = document.getElementById('pollCreateForm');
    const toggle = document.getElementById('togglePollForm');
    const hint = document.getElementById('pollCreateHint');
    const optionsBox = document.getElementById('pollOptions');
    const addBtn = document.getElementById('addPollOption');
    const status = document.getElementById('pollCreateStatus');
    const token = localStorage.getItem('token');
    const username = localStorage.getItem('username');
    if (!form || !hint) return;

    if (!token || !username) {
        hint.innerHTML = '登录后可以发起投票。<a href="login.html">去登录</a>';
        if (toggle) toggle.hidden = true;
        form.hidden = true;
        return;
    }

    hint.textContent = '发起后进入待审核状态，管理员通过后才会出现在公开投票列表中。';
    if (toggle) toggle.hidden = false;

    function addOption(value) {
        if (!optionsBox) return;
        const row = document.createElement('div');
        row.className = 'poll-option-row';
        const index = optionsBox.children.length + 1;
        row.innerHTML = '<input type="text" maxlength="60" placeholder="选项 ' + index + '">' +
            '<button type="button" class="remove-option" aria-label="删除选项">×</button>';
        row.querySelector('.remove-option').addEventListener('click', function () {
            if (optionsBox.children.length <= 2) {
                alert('至少保留 2 个选项');
                return;
            }
            row.remove();
        });
        if (value) row.querySelector('input').value = value;
        optionsBox.appendChild(row);
    }

    if (!optionsBox.children.length) {
        addOption();
        addOption();
    }
    if (addBtn) addBtn.addEventListener('click', function () { addOption(); });

    if (toggle) {
        toggle.addEventListener('click', function () {
            form.hidden = !form.hidden;
            if (!form.hidden) {
                const first = form.querySelector('input');
                if (first) first.focus();
            }
        });
    }

    if (window.PollAPI && window.PollAPI.supportsModeration) {
        window.PollAPI.supportsModeration().then(function (ok) {
            if (!ok) {
                hint.textContent = '投票审核功能尚未启用，请联系管理员执行数据库升级 SQL。';
                if (toggle) toggle.hidden = true;
                form.hidden = true;
            }
        });
    }

    form.addEventListener('submit', async function (e) {
        e.preventDefault();
        const titleInput = document.getElementById('pollTitle');
        const descInput = document.getElementById('pollDescription');
        const title = titleInput ? titleInput.value.trim() : '';
        const description = descInput ? descInput.value.trim() : '';
        const options = Array.from(optionsBox.querySelectorAll('input')).map(function (input) {
            return input.value.trim();
        }).filter(Boolean);

        if (!title) {
            status.textContent = '请输入投票标题';
            titleInput.focus();
            return;
        }
        if (options.length < 2) {
            status.textContent = '至少需要 2 个选项';
            return;
        }
        if (new Set(options).size !== options.length) {
            status.textContent = '选项不能重复';
            return;
        }

        const submitBtn = form.querySelector('.submit-btn');
        const btnText = submitBtn ? submitBtn.querySelector('.btn-text') : null;
        if (submitBtn) submitBtn.disabled = true;
        if (btnText) btnText.textContent = '提交中…';
        status.textContent = '';

        try {
            const result = await window.PollAPI.create(title, options, username, {
                status: 'pending',
                description: description
            });
            status.textContent = result.message + '。审核通过后会出现在公开列表。';
            form.reset();
            optionsBox.innerHTML = '';
            addOption();
            addOption();
            form.hidden = true;
            if (toggle) toggle.hidden = false;
        } catch (error) {
            status.textContent = '提交失败：' + friendlyError(error);
        } finally {
            if (submitBtn) submitBtn.disabled = false;
            if (btnText) btnText.textContent = '提交审核';
        }
    });
}

function getStoredPolls() {
    const stored = localStorage.getItem('shadowFightPolls');
    if (stored) {
        try {
            return JSON.parse(stored);
        } catch (e) {
            console.error("解析投票数据失败:", e);
            return [];
        }
    }
    return [];
}

// 模拟用户投票记录
const userVotes = {};

// 投票数据访问：配置 Supabase 后共享数据，否则退回浏览器本地存储
async function api(path, options = {}) {
    const parts = path.split('/').filter(Boolean);

    if (path === '/api/polls' || parts.join('/') === 'api/polls') {
        return window.PollAPI.list();
    }

    if (parts.length === 3 && parts[0] === 'api' && parts[1] === 'polls') {
        const pollId = parseInt(parts[2]);
        if (options.method === 'DELETE') {
            return window.PollAPI.remove(pollId);
        }
        return window.PollAPI.get(pollId);
    }

    if (parts.length === 4 && parts[0] === 'api' && parts[1] === 'polls' && parts[3] === 'vote') {
        const body = JSON.parse(options.body || '{}');
        if (!body.optionId) {
            throw new Error("请选择投票选项");
        }
        return window.PollAPI.vote(parseInt(parts[2]), body.optionId);
    }

    if (parts.length === 4 && parts[0] === 'api' && parts[1] === 'polls' && parts[3] === 'results') {
        return window.PollAPI.results(parseInt(parts[2]));
    }

    throw new Error("API路径不存在: " + path);
}

async function loadPolls() {
    try {
        console.log("开始加载投票列表...");
        const polls = await api("/api/polls");
        const ul = document.getElementById("pollList");
        ul.innerHTML = "";

        if (polls.length === 0) {
            ul.innerHTML = '<li class="no-polls">暂无投票活动</li>';
            // 同时清空详情区域
            document.getElementById("pollDetail").innerHTML = "";
            return;
        }

        // 获取当前用户角色
        const role = localStorage.getItem("role");
        const isAdmin = role === "admin";

        polls.forEach(p => {
            const li = document.createElement("li");
            li.className = "poll-item";

            // 管理员显示删除按钮
            li.innerHTML = `
                    <div class="poll-item-content">
                        <a href="#" onclick="showPoll(${p.id})" class="poll-link">
                            <span class="poll-title">${escapeHtml(p.title)}</span>
                            <span class="poll-description">${escapeHtml(p.description || '')}</span>
                            <span class="poll-arrow">→</span>
                        </a>
                        ${isAdmin ? `
                            <button class="delete-poll-btn" onclick="deletePoll(${p.id}, '${escapeHtml(p.title)}')" title="删除投票">
                                🗑️
                            </button>
                        ` : ''}
                    </div>
                `;
            ul.appendChild(li);
        });

        console.log("投票列表加载成功，共", polls.length, "个投票");

    } catch (error) {
        console.error("加载投票列表失败:", error);
        document.getElementById("pollList").innerHTML =
            '<li class="error">' + escapeHtml(friendlyError(error)) + '</li>';
    }
}

// 把技术错误转换成友好提示
function friendlyError(error) {
    const message = String((error && error.message) || error || '');
    if (/审核功能尚未启用|数据库升级/i.test(message)) return '投票审核功能尚未启用，请联系管理员执行数据库升级 SQL。';
    if (/does not exist|relation/i.test(message)) return '数据尚未初始化，请先执行数据库配置 SQL。';
    if (/permission denied|row-level security|policy|42501/i.test(message)) return '权限不足：请确认已执行投票审核 SQL，或退出后重新登录。';
    if (/jwt|invalid|expired|unauthorized/i.test(message)) return '登录状态已失效，请退出后重新登录。';
    return '暂时无法加载，请稍后再试。';
}

// 工具函数：转义HTML特殊字符
function escapeHtml(text) {
    if (!text) return '';
    return text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

// 修复：删除投票函数
async function deletePoll(pollId, pollTitle) {
    // 检查pollId是否为有效数字
    if (isNaN(pollId) || pollId <= 0) {
        console.error("无效的投票ID:", pollId);
        alert("无效的投票ID");
        return;
    }

    if (!confirm(`确定要删除投票"${pollTitle}"吗？此操作不可撤销！`)) {
        return;
    }

    const deleteBtn = event && event.target;
    let originalHTML = "";
    if (deleteBtn) {
        originalHTML = deleteBtn.innerHTML;
        // 显示加载状态
        deleteBtn.innerHTML = '删除中...';
        deleteBtn.disabled = true;
        deleteBtn.style.opacity = '0.7';
    }

    try {
        console.log("开始删除投票:", { pollId, pollTitle });

        // 调用API删除投票
        const result = await api(`/api/polls/${pollId}`, {
            method: "DELETE"
        });

        console.log("删除投票API响应:", result);

        if (result && result.success) {
            // 显示成功消息
            alert("投票删除成功！");

            // 重新加载投票列表
            await loadPolls();

            // 清空投票详情区域
            document.getElementById("pollDetail").innerHTML = "";

            console.log("投票删除成功:", result.deletedPoll);
        } else {
            throw new Error(result ? result.message : "未知错误");
        }

    } catch (error) {
        console.error("删除投票失败详情:", error);

        // 提供更详细的错误信息
        let errorMessage = "删除失败";
        if (error.message.includes("只有管理员可以删除投票")) {
            errorMessage = "您没有删除投票的权限";
        } else if (error.message.includes("投票不存在")) {
            errorMessage = "要删除的投票不存在，可能已被其他管理员删除";
        } else if (error.message.includes("未授权访问")) {
            errorMessage = "请先登录";
        } else {
            errorMessage = "删除失败: " + error.message;
        }

        alert(errorMessage);

    } finally {
        // 恢复按钮状态
        if (deleteBtn) {
            deleteBtn.innerHTML = originalHTML || "🗑️";
            deleteBtn.disabled = false;
            deleteBtn.style.opacity = '1';
        }
    }
}

async function showPoll(id) {
    try {
        const data = await api(`/api/polls/${id}`);

        let html = `
                <div class="poll-header">
                    <h2>${escapeHtml(data.poll.title)}</h2>
                    <div class="poll-description">${escapeHtml(data.poll.description || '')}</div>
                    <div class="poll-status ${data.voted ? 'voted' : 'not-voted'}">
                        ${data.voted ? '已投票' : '未投票'}
                    </div>
                </div>
            `;

        const loggedIn = !!(localStorage.getItem("token") && localStorage.getItem("username"));
        if (!data.voted && !loggedIn) {
            html += `
                    <div class="poll-login-hint">
                        登录后即可参与投票。
                        <a href="login.html" class="vote-btn" style="display:inline-block;text-decoration:none">去登录</a>
                    </div>
                `;
        } else if (!data.voted) {
            html += `
                    <div class="vote-form">
                        <h4>请选择一个选项投票：</h4>
                        <div class="options-list">
                `;

            data.options.forEach(o => {
                html += `
                        <label class="option-radio">
                            <input type="radio" name="opt" value="${o.id}">
                            <span class="radio-custom"></span>
                            <span class="option-text">${escapeHtml(o.text)}</span>
                        </label>
                    `;
            });

            html += `
                        </div>
                        <button class="vote-btn" onclick="vote(${id})">提交投票</button>
                    </div>
                `;
        } else {
            html += `
                    <div class="poll-results">
                        <button class="results-btn" onclick="loadResults(${id})">查看结果</button>
                        <div id="results" class="results-container"></div>
                    </div>
                `;
        }

        document.getElementById("pollDetail").innerHTML = html;

        if (data.voted) {
            await loadResults(id);
        }
    } catch (error) {
        console.error("加载投票详情失败:", error);
        document.getElementById("pollDetail").innerHTML =
            '<div class="error">' + escapeHtml(friendlyError(error)) + '</div>';
    }
}

async function vote(pollId) {
    if (!localStorage.getItem("token") || !localStorage.getItem("username")) {
        localStorage.setItem('targetPage', window.location.pathname);
        window.location.href = 'login.html';
        return;
    }
    const selected = document.querySelector('input[name="opt"]:checked');
    if (!selected) {
        alert("请选择一个选项");
        return;
    }

    try {
        await api(`/api/polls/${pollId}/vote`, {
            method: "POST",
            body: JSON.stringify({ optionId: parseInt(selected.value) })
        });

        alert("投票成功！");
        showPoll(pollId);
    } catch (error) {
        alert("投票失败: " + error.message);
    }
}

async function loadResults(pollId) {
    try {
        const rows = await api(`/api/polls/${pollId}/results`);
        const total = rows.reduce((sum, r) => sum + r.count, 0);

        let html = `<h4>投票结果（总票数：${total}）</h4>`;
        rows.forEach(r => {
            const pct = total ? ((r.count / total) * 100).toFixed(1) : 0;
            const width = total ? (r.count / total) * 100 : 0;

            html += `
                    <div class="result-item">
                        <div class="result-info">
                            <span class="result-text">${escapeHtml(r.text)}</span>
                            <span class="result-stats">${r.count} 票（${pct}%）</span>
                        </div>
                        <div class="result-bar">
                            <div class="result-fill" style="width: ${width}%"></div>
                        </div>
                    </div>
                `;
        });

        document.getElementById("results").innerHTML = html;
    } catch (error) {
        console.error("加载结果失败:", error);
        document.getElementById("results").innerHTML =
            '<div class="error">加载结果失败: ' + error.message + '</div>';
    }
}