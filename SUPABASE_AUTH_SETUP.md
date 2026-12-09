# Supabase Auth 接入说明

前端已完成改造：登录/注册现在使用邮箱 + 密码，并通过 Supabase Auth REST API 完成认证；未填写 `docs/javascript/config.js` 时仍退回浏览器本地模拟登录。

## 1. 开启邮箱登录

1. 进入 Supabase 项目 → **Authentication → Providers → Email**，确认已启用。
2. 如果希望注册后立即登录，在 **Authentication → Settings** 中关闭 **Confirm email**；否则用户需先去邮箱确认，再回网站登录。
3. 在 `docs/javascript/config.js` 填入：
   ```js
   window.SUPABASE_URL = "https://你的项目ID.supabase.co";
   window.SUPABASE_ANON_KEY = "sb_publishable_...";
   ```

## 2. 设置管理员

前端读取 JWT 中的 `app_metadata.role`（优先）或 `user_metadata.role` 判断管理员。请**不要**让用户自己通过 `updateUser` 修改 `user_metadata.role`。

推荐在 Supabase 控制台 → **Authentication → Users** 选中用户，编辑 `app_metadata`：

```json
{ "role": "admin" }
```

也可以用 SQL（把邮箱换成你的）：

```sql
update auth.users
set raw_app_meta_data = raw_app_meta_data || '{"role":"admin"}'::jsonb
where email = 'you@example.com';
```

## 3. 用 RLS 真正限制管理操作

在 SQL Editor 执行：

```sql
create or replace function public.is_admin()
returns boolean
language sql
security definer
stable
as $$
  select coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false);
$$;

-- 投票数据：所有人可读，登录用户可投票
create policy "polls read" on public.polls for select to anon, authenticated using (true);
create policy "options read" on public.poll_options for select to anon, authenticated using (true);
create policy "votes read" on public.votes for select to anon, authenticated using (true);
create policy "votes insert" on public.votes for insert to authenticated with check (auth.uid() is not null);

-- 只有管理员能创建 / 删除投票
create policy "polls insert admin" on public.polls for insert to authenticated with check (public.is_admin());
create policy "polls delete admin" on public.polls for delete to authenticated using (public.is_admin());
create policy "options insert admin" on public.poll_options for insert to authenticated with check (public.is_admin());

-- 重新启用 RLS（如果之前是演示用的宽松策略，先 drop 掉它们）
alter table public.polls enable row level security;
alter table public.poll_options enable row level security;
alter table public.votes enable row level security;
```

> 早期演示用的宽松策略（`to anon ... using (true)` 的写策略）在正式启用 Auth 后需要删除，否则任何人仍能写入投票数据。

## 3.1 投票中心：玩家发起 + 管理员审核

投票中心现在允许登录玩家发起投票，提交后为 `pending`，管理员在 `admin_review.html` 审核通过后才公开。请在 SQL Editor 继续执行：

```sql
-- 1) 增加审核字段（已有数据默认视为已通过）
alter table public.polls add column if not exists status text not null default 'approved';
alter table public.polls add column if not exists description text default '';

alter table public.polls drop constraint if exists polls_status_check;
alter table public.polls add constraint polls_status_check
  check (status in ('pending', 'approved', 'rejected'));

-- 2) 普通玩家可以提交待审核投票（created_by 存登录邮箱）
drop policy if exists "polls insert user pending" on public.polls;
create policy "polls insert user pending" on public.polls
  for insert to authenticated
  with check (
    created_by = auth.jwt() ->> 'email'
    and status = 'pending'
  );

-- 3) 管理员审核投票（通过 / 驳回）
drop policy if exists "polls update admin" on public.polls;
create policy "polls update admin" on public.polls
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- 4) 玩家可以为自己待审核的投票写入选项
drop policy if exists "options insert user pending" on public.poll_options;
create policy "options insert user pending" on public.poll_options
  for insert to authenticated
  with check (
    exists (
      select 1 from public.polls p
      where p.id = poll_id
        and p.created_by = auth.jwt() ->> 'email'
        and p.status = 'pending'
    )
  );
```

未执行这段 SQL 时，旧投票仍可浏览和投票，但投票中心会提示「审核功能尚未启用」，并暂时隐藏玩家发起入口。

## 4. 费用

Supabase **免费版**已经包含 Auth（邮箱密码登录、50,000 MAU、500MB 数据库、无限 API 请求），个人站点通常 $0/月即可。

注意免费项目**闲置 1 周会暂停**，且最多 2 个活跃项目。若要避免暂停、需要自动备份或自定义域名，再考虑 Pro（$25/月起）。

详见：https://supabase.com/pricing
