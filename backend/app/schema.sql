-- Idempotent: safe to run on every startup, and on a database that already has
-- the older tables (missing columns are added, nothing is dropped).

create table if not exists users (
    id                   serial primary key,
    username             text not null,
    password_hash        text not null,
    role                 text not null check (role in ('admin', 'manager')),
    active               boolean not null default true,
    must_change_password boolean not null default false,
    created_at           timestamptz not null default now()
);
create unique index if not exists users_username_lower_idx on users (lower(username));

create table if not exists sessions (
    token_hash text primary key,
    user_id    int not null references users(id) on delete cascade,
    created_at timestamptz not null default now(),
    expires_at timestamptz not null
);
create index if not exists sessions_user_idx on sessions (user_id);

create table if not exists quick_links (
    id         serial primary key,
    title      text not null,
    href       text not null,
    icon       text not null default 'link',
    keywords   text,
    sort_order int not null default 0,
    enabled    boolean not null default true
);
alter table quick_links add column if not exists keywords text;

create table if not exists doc_tiles (
    id         serial primary key,
    title      text not null,
    href       text,  -- null until a PDF or link is added; hidden from the site until then
    icon       text not null default 'doc',
    keywords   text,
    sort_order int not null default 0,
    enabled    boolean not null default true
);
alter table doc_tiles add column if not exists keywords text;
alter table doc_tiles alter column href drop not null;

create table if not exists news_items (
    id           serial primary key,
    title        text not null,
    summary      text,
    url          text,
    published_at timestamptz not null default now(),
    enabled      boolean not null default true
);

create table if not exists whats_new (
    id           serial primary key,
    title        text not null,
    body         text not null,
    url          text,
    active       boolean not null default true,
    published_at timestamptz not null default now()
);
