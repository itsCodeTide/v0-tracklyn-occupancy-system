alter table public.user_preferences
  add column settings_data jsonb not null default '{}'::jsonb
    check (jsonb_typeof(settings_data) = 'object');

comment on column public.user_preferences.settings_data is
  'Allowlisted notification, gaming, and user-entered profile preferences. Excludes wallet balances, card numbers, and payment secrets.';

grant update(locale,timezone,email_booking_updates,email_marketing,sms_booking_updates,favorite_games,preferred_platform,settings_data)
  on public.user_preferences to authenticated;
