-- "Eyes on the front" ends by itself at this time, so nobody stays stuck.
alter table workshops add column if not exists attention_until timestamptz;
-- When a student asked for help. Empty once they cancel or the instructor has been.
alter table participants add column if not exists help_at timestamptz;
