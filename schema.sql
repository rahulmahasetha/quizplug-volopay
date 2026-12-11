create table if not exists users (
  id         serial primary key,
  email      text unique not null,
  password   text not null,
  api_key    text unique not null,
  created_at timestamptz default now()
);

create table if not exists quizzes (
  id         text primary key,
  user_id    int not null references users(id) on delete cascade,
  title      text not null,
  questions  jsonb not null default '[]',
  published  boolean not null default false,
  created_at timestamptz default now()
);

create table if not exists submissions (
  id         serial primary key,
  quiz_id    text not null references quizzes(id) on delete cascade,
  name       text not null,
  answers    jsonb not null,
  score      int not null,
  total      int not null,
  created_at timestamptz default now()
);

-- One attempt per student name per quiz (case-insensitive).
create unique index if not exists submissions_one_per_name on submissions (quiz_id, lower(name));
