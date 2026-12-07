ALTER TABLE public.profiles
  ALTER COLUMN language SET DEFAULT 'id';

ALTER TABLE public.organizations
  ALTER COLUMN language SET DEFAULT 'id';

ALTER TABLE public.organizations
  ALTER COLUMN currency SET DEFAULT 'IDR';

UPDATE public.profiles
SET language = 'id', updated_at = now()
WHERE language IS NULL OR language = '' OR language = 'en';

UPDATE public.organizations
SET language = 'id'
WHERE language IS NULL OR language = '' OR language = 'en';

UPDATE public.organizations
SET currency = 'IDR'
WHERE currency IS NULL OR currency = '' OR currency = 'USD';

UPDATE public.settings
SET value = jsonb_set(
              jsonb_set(
                jsonb_set(
                  jsonb_set(
                    COALESCE(value, '{}'::jsonb),
                    '{default_language}',
                    '"id"'::jsonb,
                    true
                  ),
                  '{enabled_languages}',
                  '["id","en"]'::jsonb,
                  true
                ),
                '{default_currency}',
                '"IDR"'::jsonb,
                true
              ),
              '{enabled_currencies}',
              '["IDR"]'::jsonb,
              true
            ),
    updated_at = now()
WHERE scope::text = 'platform'
  AND key = 'localization';
