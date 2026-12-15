create extension if not exists pgcrypto;
create table users(id uuid primary key default gen_random_uuid(), username text not null unique, password_hash text not null, created_at timestamptz default now());
create table items(id uuid primary key default gen_random_uuid(), user_id uuid not null references users(id) on delete cascade, title text not null, category text not null, target_year int not null, done boolean default false, what_you_learn text, photo_url text, created_at timestamptz default now(), updated_at timestamptz default now());
create table micro_steps(id uuid primary key default gen_random_uuid(), item_id uuid not null references items(id) on delete cascade, title text not null, done boolean default false, position int default 0);
alter table users enable row level security; alter table items enable row level security; alter table micro_steps enable row level security;
