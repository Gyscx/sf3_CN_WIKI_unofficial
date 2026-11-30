/*
 * 认证模块：
 * - 配置了 Supabase（config.js）时使用 Supabase Auth（邮箱 + 密码）
 * - 未配置时退回浏览器本地模拟登录，保证静态站仍可用
 */
(function () {
    'use strict';

    const USERS_KEY = 'sf3_users';
    const ADMIN_USERNAME_KEY = 'sf3_admin_username';

    // ---------- 本地回退 ----------
    function readUsers() {
        try {
            const raw = localStorage.getItem(USERS_KEY);
            const list = raw ? JSON.parse(raw) : [];
            return Array.isArray(list) ? list : [];
        } catch (e) {
            return [];
        }
    }

    function writeUsers(users) {
        localStorage.setItem(USERS_KEY, JSON.stringify(users));
    }

    function localRegister(identifier, password) {
        const name = String(identifier || '').trim();
        if (!name || !password) return { ok: false, error: '请输入邮箱和密码' };
        if (readUsers().some(function (u) { return u.username === name; })) {
            return { ok: false, error: '账户已存在' };
        }
        const users = readUsers();
        users.push({ username: name, password: password, role: 'user' });
        writeUsers(users);
        return { ok: true, username: name, role: 'user' };
    }

    function localLogin(identifier, password) {
        const name = String(identifier || '').trim();
        if (!name || !password) return { ok: false, error: '请输入邮箱和密码' };
        const user = readUsers().find(function (u) { return u.username === name; });
        if (!user || user.password !== password) return { ok: false, error: '邮箱或密码错误' };
        return {
            ok: true,
            username: name,
            role: user.role || 'user',
            token: 'local_token_' + Date.now()
        };
    }

    function localLogout() {
        localStorage.removeItem('token');
        localStorage.removeItem('username');
        localStorage.removeItem('role');
    }

    // ---------- Supabase Auth ----------
    function supabaseConfig() {
        const url = String(window.SUPABASE_URL || '');
        const key = String(window.SUPABASE_ANON_KEY || '');
        const configured = url.indexOf('YOUR_PROJECT_ID') === -1 &&
            key.indexOf('YOUR_PUBLISHABLE_KEY') === -1 &&
            url.length > 0 && key.length > 0;
        return configured ? { url: url.replace(/\/+$/, ''), key: key } : null;
    }

    async function authRequest(config, path, body, token) {
        const headers = { 'apikey': config.key, 'Content-Type': 'application/json' };
        if (token) headers.Authorization = 'Bearer ' + token;
        const res = await fetch(config.url + '/auth/v1' + path, {
            method: 'POST',
            headers: headers,
            body: body ? JSON.stringify(body) : undefined
        });
        const text = await res.text();
        let data = null;
        try { data = text ? JSON.parse(text) : null; } catch (e) { data = text; }
        if (!res.ok) {
            const message = (data && (data.msg || data.message)) || ('认证请求失败（HTTP ' + res.status + '）');
            throw new Error(message);
        }
        return data;
    }

    function roleFromSession(data) {
        const token = data && data.access_token;
        if (!token) return 'user';
        try {
            const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
            const payload = JSON.parse(atob(part));
            return (payload.app_metadata && payload.app_metadata.role) ||
                (payload.user_metadata && payload.user_metadata.role) || 'user';
        } catch (e) {
            return 'user';
        }
    }

    async function supabaseRegister(identifier, password, config) {
        const data = await authRequest(config, '/signup', { email: identifier, password: password });
        if (data && data.access_token) {
            return {
                ok: true,
                username: identifier,
                role: roleFromSession(data),
                token: data.access_token
            };
        }
        return {
            ok: false,
            needsConfirmation: true,
            error: '注册成功，请查收确认邮件后再登录'
        };
    }

    async function supabaseLogin(identifier, password, config) {
        const data = await authRequest(config, '/token?grant_type=password', { email: identifier, password: password });
        return {
            ok: true,
            username: identifier,
            role: roleFromSession(data),
            token: data.access_token
        };
    }

    // ---------- 对外 API ----------
    async function register(identifier, password) {
        const config = supabaseConfig();
        if (!config) return localRegister(identifier, password);
        try {
            return await supabaseRegister(identifier, password, config);
        } catch (error) {
            return { ok: false, error: error.message };
        }
    }

    async function login(identifier, password) {
        const config = supabaseConfig();
        if (!config) return localLogin(identifier, password);
        try {
            return await supabaseLogin(identifier, password, config);
        } catch (error) {
            return { ok: false, error: error.message === 'Invalid login credentials' ? '邮箱或密码错误' : error.message };
        }
    }

    async function logout() {
        const config = supabaseConfig();
        const token = localStorage.getItem('token');
        if (config && token && token.indexOf('local_token_') !== 0) {
            try { await authRequest(config, '/logout', null, token); } catch (e) { /* 忽略 */ }
        }
        localLogout();
    }

    window.SF3Auth = {
        register: register,
        login: login,
        logout: logout,
        readUsers: readUsers,
        isUsingSupabase: function () { return !!supabaseConfig(); },
        adminUsername: function () { return localStorage.getItem(ADMIN_USERNAME_KEY) || ''; }
    };
})();
