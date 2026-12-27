alter table public.firebase_user_accounts
  add column preferences_data jsonb not null default '{}'::jsonb
  check (jsonb_typeof(preferences_data) = 'object');

comment on column public.firebase_user_accounts.preferences_data is
  'Allowlisted notification, gaming, and user-entered UPI display preferences. Excludes wallet balances, card numbers, and payment secrets.';
