-- =====================================================================
-- MultiOrder Global • Multi-Tenant + Subscriptions + Owner Auth (v3.1)
-- בטוח להרצה חוזרת ב-SQL Editor של Supabase (שומר את כל הנתונים הקיימים!)
-- =====================================================================

-- 1. טבלת תבניות תחומים גלובלית
CREATE TABLE IF NOT EXISTS public.industry_templates (
  id text PRIMARY KEY,
  version int DEFAULT 2,
  name_he text NOT NULL,
  name_en text NOT NULL,
  icon text DEFAULT '🛠️',
  default_color text DEFAULT '#0f766e',
  config jsonb NOT NULL,
  updated_at timestamptz DEFAULT now()
);

-- 2. טבלת ארגונים / עסקים
CREATE TABLE IF NOT EXISTS public.organizations (
  id text PRIMARY KEY,
  invite_code text UNIQUE NOT NULL,
  company_name text NOT NULL,
  logo_url text DEFAULT '',
  brand_color text DEFAULT '#0f766e',
  template_id text NOT NULL REFERENCES public.industry_templates(id) DEFAULT 'maintenance',
  lang text DEFAULT 'he',
  custom_labels jsonb DEFAULT '{}'::jsonb,
  custom_categories jsonb DEFAULT '[]'::jsonb,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- שדרוג עמודות מנויים, תקופת ניסיון, חשבון בעל עסק ומחלקות (ארגון)
ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS owner_user_id uuid;
ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS owner_email text DEFAULT '';
ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS plan text NOT NULL DEFAULT 'trial';
ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS billing_cycle text DEFAULT 'monthly';
ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS subscription_status text NOT NULL DEFAULT 'trialing';
ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS trial_ends_at timestamptz DEFAULT (now() + interval '30 days');
ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS current_period_end timestamptz;
ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS billing_provider text DEFAULT '';
ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS billing_customer_id text DEFAULT '';
ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS billing_subscription_id text DEFAULT '';
ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS parent_org_id text DEFAULT '';

-- הענקת 30 ימי ניסיון לארגונים קיימים שעוד לא היה להם תאריך סיום ניסיון
UPDATE public.organizations
SET trial_ends_at = now() + interval '30 days',
    plan = COALESCE(NULLIF(plan, ''), 'trial'),
    subscription_status = COALESCE(NULLIF(subscription_status, ''), 'trialing')
WHERE trial_ends_at IS NULL AND plan = 'trial';

-- 3. טבלת קודי הפעלה / רישיונות (למכירה ישירה, ביט, העברה בנקאית או VIP)
CREATE TABLE IF NOT EXISTS public.activation_codes (
  code text PRIMARY KEY,
  plan text NOT NULL CHECK (plan IN ('starter', 'business', 'enterprise')),
  duration_days int NOT NULL DEFAULT 30,
  max_uses int NOT NULL DEFAULT 1,
  used_count int NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  notes text DEFAULT '',
  created_at timestamptz DEFAULT now()
);

-- 4. טבלת משימות / קריאות / משלוחים — מבודדת לפי organization_id
CREATE TABLE IF NOT EXISTS public.tickets (
  organization_id text NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  id text NOT NULL,
  town text DEFAULT '',
  kindergarten text DEFAULT '',
  category text DEFAULT 'כללי',
  title text NOT NULL,
  description text DEFAULT '',
  priority text DEFAULT 'רגילה',
  status text DEFAULT 'פתוחה',
  assigned_to text DEFAULT '',
  materials jsonb DEFAULT '[]'::jsonb,
  photo_before text DEFAULT '',
  photo_after text DEFAULT '',
  notes text DEFAULT '',
  created_at timestamptz DEFAULT now(),
  PRIMARY KEY (organization_id, id)
);

-- 5. טבלת הגדרות ונתוני הארגון
CREATE TABLE IF NOT EXISTS public.app_config (
  organization_id text NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  key text NOT NULL,
  value jsonb NOT NULL,
  updated_at timestamptz DEFAULT now(),
  PRIMARY KEY (organization_id, key)
);

CREATE INDEX IF NOT EXISTS idx_mo_tickets_org_status ON public.tickets (organization_id, status);
CREATE INDEX IF NOT EXISTS idx_mo_app_config_org ON public.app_config (organization_id);
CREATE INDEX IF NOT EXISTS idx_mo_orgs_invite ON public.organizations (upper(invite_code));
CREATE INDEX IF NOT EXISTS idx_mo_orgs_owner ON public.organizations (owner_user_id);
CREATE INDEX IF NOT EXISTS idx_mo_orgs_parent ON public.organizations (parent_org_id);

-- 6. פונקציות שרת (שעון שרת, איתור חברה, חשבון בעל עסק, והפעלת קוד מנוי)
CREATE OR REPLACE FUNCTION public.get_server_time()
RETURNS timestamptz
LANGUAGE sql
SECURITY DEFINER
AS $$
  SELECT now();
$$;

CREATE OR REPLACE FUNCTION public.find_organization_by_invite(p_code text)
RETURNS SETOF public.organizations
LANGUAGE sql
SECURITY DEFINER
AS $$
  SELECT * FROM public.organizations
  WHERE upper(invite_code) = upper(trim(p_code))
  LIMIT 1;
$$;

-- בדיקת הרשאת כתיבה אמיתית בשרת (שעון Supabase — לא ניתן לזייף מהטלפון)
CREATE OR REPLACE FUNCTION public.mo_org_can_write(p_org_id text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_org public.organizations%ROWTYPE;
  v_parent public.organizations%ROWTYPE;
BEGIN
  SELECT * INTO v_org FROM public.organizations WHERE id = p_org_id;
  IF NOT FOUND THEN
    RETURN false;
  END IF;

  -- אם זו מחלקת משנה בחבילת Enterprise, בודקים את ארגון-האב
  IF COALESCE(v_org.parent_org_id, '') <> '' THEN
    SELECT * INTO v_parent FROM public.organizations WHERE id = v_org.parent_org_id;
    IF FOUND AND v_parent.plan = 'enterprise' AND v_parent.subscription_status = 'active'
       AND (v_parent.current_period_end IS NULL OR v_parent.current_period_end > now()) THEN
      RETURN true;
    END IF;
  END IF;

  -- תקופת ניסיון פעילה
  IF v_org.plan = 'trial' THEN
    RETURN (v_org.trial_ends_at IS NULL OR v_org.trial_ends_at > now());
  END IF;

  -- מנוי פעיל בתשלום
  IF v_org.plan IN ('starter', 'business', 'enterprise') AND v_org.subscription_status = 'active' THEN
    RETURN (v_org.current_period_end IS NULL OR v_org.current_period_end > now());
  END IF;

  RETURN false;
END;
$$;

-- הגנה בצד השרת: מניעת זיוף שדות מנוי ותאריך ניסיון מהדפדפן
CREATE OR REPLACE FUNCTION public.mo_protect_org_billing_fields()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_parent public.organizations%ROWTYPE;
  v_dept_count int;
BEGIN
  IF current_setting('role', true) IN ('anon', 'authenticated')
     AND coalesce(current_setting('app.mo_allow_billing_write', true), '') <> '1' THEN
    IF TG_OP = 'INSERT' THEN
      -- אם בעל מנוי Enterprise פותח מחלקה נוספת (עד 3 מחלקות כולל הראשית)
      IF COALESCE(NEW.parent_org_id, '') <> '' THEN
        SELECT * INTO v_parent FROM public.organizations WHERE id = NEW.parent_org_id;
        SELECT count(*) INTO v_dept_count FROM public.organizations WHERE parent_org_id = NEW.parent_org_id;
        IF FOUND AND v_parent.plan = 'enterprise' AND v_parent.subscription_status = 'active'
           AND (v_parent.current_period_end IS NULL OR v_parent.current_period_end > now())
           AND v_dept_count < 2 THEN
          NEW.plan := 'enterprise';
          NEW.subscription_status := 'active';
          NEW.current_period_end := v_parent.current_period_end;
          NEW.billing_provider := v_parent.billing_provider;
          NEW.trial_ends_at := v_parent.trial_ends_at;
        ELSE
          NEW.parent_org_id := '';
          NEW.plan := 'trial';
          NEW.subscription_status := 'trialing';
          NEW.trial_ends_at := now() + interval '30 days';
          NEW.current_period_end := NULL;
          NEW.billing_provider := '';
        END IF;
      ELSE
        NEW.plan := 'trial';
        NEW.subscription_status := 'trialing';
        NEW.trial_ends_at := now() + interval '30 days';
        NEW.current_period_end := NULL;
        NEW.billing_provider := '';
        NEW.billing_customer_id := '';
        NEW.billing_subscription_id := '';
      END IF;
    ELSIF TG_OP = 'UPDATE' THEN
      NEW.plan := OLD.plan;
      NEW.billing_cycle := OLD.billing_cycle;
      NEW.subscription_status := OLD.subscription_status;
      NEW.trial_ends_at := OLD.trial_ends_at;
      NEW.current_period_end := OLD.current_period_end;
      NEW.billing_provider := OLD.billing_provider;
      NEW.billing_customer_id := OLD.billing_customer_id;
      NEW.billing_subscription_id := OLD.billing_subscription_id;
      NEW.parent_org_id := OLD.parent_org_id;
      -- מניעת השתלטות על בעלות של ארגון שכבר משויך לבעלים אחר
      IF OLD.owner_user_id IS NOT NULL AND NEW.owner_user_id IS DISTINCT FROM OLD.owner_user_id THEN
        NEW.owner_user_id := OLD.owner_user_id;
        NEW.owner_email := OLD.owner_email;
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_mo_protect_org_billing ON public.organizations;
CREATE TRIGGER trg_mo_protect_org_billing
  BEFORE INSERT OR UPDATE ON public.organizations
  FOR EACH ROW EXECUTE FUNCTION public.mo_protect_org_billing_fields();

-- אכיפת מצב צפייה-בלבד בשרת על טבלאות tickets ו-app_config כשהניסיון או המנוי פגו
CREATE OR REPLACE FUNCTION public.mo_enforce_ticket_subscription()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_org_id text;
BEGIN
  IF current_setting('role', true) IN ('anon', 'authenticated') THEN
    v_org_id := CASE WHEN TG_OP = 'DELETE' THEN OLD.organization_id ELSE NEW.organization_id END;
    IF NOT public.mo_org_can_write(v_org_id) THEN
      RAISE EXCEPTION 'MO_SUBSCRIPTION_EXPIRED' USING ERRCODE = 'P0001';
    END IF;
  END IF;
  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_mo_enforce_ticket_sub ON public.tickets;
CREATE TRIGGER trg_mo_enforce_ticket_sub
  BEFORE INSERT OR UPDATE OR DELETE ON public.tickets
  FOR EACH ROW EXECUTE FUNCTION public.mo_enforce_ticket_subscription();

DROP TRIGGER IF EXISTS trg_mo_enforce_app_config_sub ON public.app_config;
CREATE TRIGGER trg_mo_enforce_app_config_sub
  BEFORE INSERT OR UPDATE OR DELETE ON public.app_config
  FOR EACH ROW EXECUTE FUNCTION public.mo_enforce_ticket_subscription();

-- שליפת כל הארגונים והמחלקות של בעל עסק מחובר (סנכרון מחשב + אנדרואיד)
CREATE OR REPLACE FUNCTION public.get_my_organizations()
RETURNS SETOF public.organizations
LANGUAGE sql
SECURITY DEFINER
AS $$
  SELECT * FROM public.organizations
  WHERE auth.uid() IS NOT NULL
    AND (
      owner_user_id = auth.uid()
      OR (
        COALESCE(owner_email, '') <> ''
        AND lower(owner_email) = lower(COALESCE((auth.jwt() ->> 'email'), ''))
      )
    )
  ORDER BY created_at ASC;
$$;

-- שיוך ארגון קיים לחשבון בעל העסק המחובר (פעם אחת)
CREATE OR REPLACE FUNCTION public.link_organization_owner(p_org_id text)
RETURNS public.organizations
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_email text := COALESCE((auth.jwt() ->> 'email'), '');
  v_org public.organizations%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'NOT_AUTHENTICATED';
  END IF;
  SELECT * INTO v_org FROM public.organizations WHERE id = p_org_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'ORG_NOT_FOUND';
  END IF;
  IF v_org.owner_user_id IS NOT NULL AND v_org.owner_user_id <> v_uid THEN
    RAISE EXCEPTION 'ORG_ALREADY_OWNED';
  END IF;

  UPDATE public.organizations
  SET owner_user_id = v_uid,
      owner_email = v_email,
      updated_at = now()
  WHERE id = p_org_id
  RETURNING * INTO v_org;

  RETURN v_org;
END;
$$;

-- הפעלת קוד מנוי / רישיון בצד השרת (מעדכן גם מחלקות משנה ב-Enterprise)
CREATE OR REPLACE FUNCTION public.redeem_activation_code(p_org_id text, p_code text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_code_row public.activation_codes%ROWTYPE;
  v_org public.organizations%ROWTYPE;
  v_clean_code text := upper(trim(COALESCE(p_code, '')));
  v_new_end timestamptz;
BEGIN
  IF v_clean_code = '' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'EMPTY_CODE');
  END IF;

  SELECT * INTO v_code_row FROM public.activation_codes
  WHERE upper(code) = v_clean_code AND active = true
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'INVALID_CODE');
  END IF;

  IF v_code_row.used_count >= v_code_row.max_uses THEN
    RETURN jsonb_build_object('ok', false, 'error', 'CODE_ALREADY_USED');
  END IF;

  SELECT * INTO v_org FROM public.organizations WHERE id = p_org_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'ORG_NOT_FOUND');
  END IF;

  v_new_end := GREATEST(COALESCE(v_org.current_period_end, now()), now()) + make_interval(days => v_code_row.duration_days);

  PERFORM set_config('app.mo_allow_billing_write', '1', true);

  UPDATE public.organizations
  SET plan = v_code_row.plan,
      subscription_status = 'active',
      current_period_end = v_new_end,
      billing_provider = 'activation_code',
      updated_at = now()
  WHERE id = p_org_id OR parent_org_id = p_org_id;

  UPDATE public.activation_codes
  SET used_count = used_count + 1
  WHERE code = v_code_row.code;

  RETURN jsonb_build_object(
    'ok', true,
    'plan', v_code_row.plan,
    'current_period_end', v_new_end
  );
END;
$$;

-- 7. מדיניות גישה (RLS)
ALTER TABLE public.industry_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activation_codes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "mo_templates_select" ON public.industry_templates;
CREATE POLICY "mo_templates_select" ON public.industry_templates FOR SELECT USING (true);

DROP POLICY IF EXISTS "mo_orgs_all" ON public.organizations;
CREATE POLICY "mo_orgs_all" ON public.organizations FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "mo_tickets_all" ON public.tickets;
CREATE POLICY "mo_tickets_all" ON public.tickets FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "mo_app_config_all" ON public.app_config;
CREATE POLICY "mo_app_config_all" ON public.app_config FOR ALL USING (true) WITH CHECK (true);

-- טבלת קודי ההפעלה סגורה לקריאה ישירה מהדפדפן — גישה רק דרך redeem_activation_code!
DROP POLICY IF EXISTS "mo_activation_codes_deny" ON public.activation_codes;
CREATE POLICY "mo_activation_codes_deny" ON public.activation_codes FOR ALL USING (false) WITH CHECK (false);

GRANT ALL ON TABLE public.industry_templates, public.organizations, public.tickets, public.app_config TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_server_time() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.find_organization_by_invite(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mo_org_can_write(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_organizations() TO authenticated;
GRANT EXECUTE ON FUNCTION public.link_organization_owner(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.redeem_activation_code(text, text) TO anon, authenticated;

-- 8. אחסון קבצים בענן (לוגואים ותמונות)
INSERT INTO storage.buckets (id, name, public)
VALUES ('org-assets', 'org-assets', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "mo_assets_select" ON storage.objects;
CREATE POLICY "mo_assets_select" ON storage.objects FOR SELECT USING (bucket_id = 'org-assets');

DROP POLICY IF EXISTS "mo_assets_insert" ON storage.objects;
CREATE POLICY "mo_assets_insert" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'org-assets');

DROP POLICY IF EXISTS "mo_assets_update" ON storage.objects;
CREATE POLICY "mo_assets_update" ON storage.objects FOR UPDATE USING (bucket_id = 'org-assets');

-- 9. עדכון 6 תבניות התחומים (v2)
INSERT INTO public.industry_templates (id, version, name_he, name_en, icon, default_color, config)
VALUES
('delivery', 2, 'שליחויות והפצה', 'Deliveries & Logistics', '📦', '#d97706',
 '{"labels":{"site":"יעד / לקוח","sites":"יעדים","allSites":"כל היעדים","task":"משלוח","tasks":"משלוחים","worker":"שליח","requester":"מוקד / שולח","manager":"סדרן הפצה","items":"חבילות וציוד הפצה"},"statuses":{"פתוחה":{"label":"ממתין לאיסוף","icon":"📦"},"בטיפול":{"label":"בדרך ליעד","icon":"🚚"},"ממתין לחלק":{"label":"ממתין לתיאום","icon":"📞"},"טופלה":{"label":"נמסר","icon":"✅"}},"photos":{"before":"צילום איסוף","after":"הוכחת מסירה"},"categories":["משלוח רגיל","משלוח אקספרס","שביר / מיוחד","איסוף והחזרה","מסמכים","כללי"]}'::jsonb),
('cleaning', 2, 'ניקיון ואחזקה', 'Cleaning Services', '🧹', '#0284c7',
 '{"labels":{"site":"נכס / משרד","sites":"נכסים","allSites":"כל הנכסים","task":"משימת ניקיון","tasks":"משימות ניקיון","worker":"עובד/ת ניקיון","requester":"אחראי נכס","manager":"מנהל עבודה","items":"חומרי ניקיון וציוד"},"statuses":{"פתוחה":{"label":"ממתין","icon":"⏳"},"בטיפול":{"label":"בניקיון","icon":"🧹"},"ממתין לחלק":{"label":"חסר חומר","icon":"🧴"},"טופלה":{"label":"הושלם","icon":"✅"}},"photos":{"before":"מצב לפני ניקיון","after":"אישור אחרי ניקיון"},"categories":["ניקיון שוטף","פוליש והברקה","חלונות וזכוכיות","חיטוי וחדרי רחצה","ניקיון אחרי שיפוץ","כללי"]}'::jsonb),
('maintenance', 2, 'תחזוקה ותפעול מבנים', 'Facility Maintenance', '🛠️', '#0f766e',
 '{"labels":{"site":"אתר / מבנה","sites":"אתרים","allSites":"כל האתרים","task":"קריאת תחזוקה","tasks":"קריאות","worker":"טכנאי","requester":"אחראי אתר","manager":"מנהל אזור","items":"חלקים וחומרים"},"statuses":{"פתוחה":{"label":"פתוחה","icon":"⏳"},"בטיפול":{"label":"בטיפול","icon":"🔧"},"ממתין לחלק":{"label":"ממתין לחלק","icon":"📦"},"טופלה":{"label":"טופלה","icon":"✅"}},"photos":{"before":"לפני התיקון","after":"אחרי התיקון"},"categories":["אינסטלציה","חשמל","מיזוג","נגרות ואלומיניום","מסגרות ובנייה","בטיחות וחצר","כללי"]}'::jsonb),
('gardening', 2, 'גינון ופיתוח נוף', 'Landscaping & Gardening', '🌿', '#15803d',
 '{"labels":{"site":"גינה / שטח","sites":"גינות","allSites":"כל הגינות","task":"עבודת גינון","tasks":"עבודות גינון","worker":"גנן","requester":"לקוח / ועד","manager":"מנהל עבודה","items":"ציוד וחומרי גינון"},"statuses":{"פתוחה":{"label":"מתוכנן","icon":"⏳"},"בטיפול":{"label":"בביצוע","icon":"🌿"},"ממתין לחלק":{"label":"חסר ציוד","icon":"🪴"},"טופלה":{"label":"הושלם","icon":"✅"}},"photos":{"before":"לפני עבודה","after":"אחרי גינון"},"categories":["כיסוח וגיזום","מערכת השקיה","שתילה ודישון","ניקוי שטח ומפוח","עצים וגדר חיה","כללי"]}'::jsonb),
('pest', 2, 'הדברה ותברואה', 'Pest Control', '🪲', '#b45309',
 '{"labels":{"site":"נכס / עסק","sites":"נכסים","allSites":"כל הנכסים","task":"קריאת הדברה","tasks":"קריאות הדברה","worker":"מדביר","requester":"לקוח","manager":"מנהל תפעול","items":"חומרי הדברה וציוד"},"statuses":{"פתוחה":{"label":"פתוחה","icon":"⏳"},"בטיפול":{"label":"בטיפול","icon":"🪲"},"ממתין לחלק":{"label":"נדרש מעקב","icon":"🔍"},"טופלה":{"label":"הודבר","icon":"✅"}},"photos":{"before":"תיעוד לפני טיפול","after":"אישור הדברה"},"categories":["תיקנים ונמלים","מכרסמים","יתושים ומעופפים","יונים והרחקה","ביקורת תקופתית","כללי"]}'::jsonb),
('custom', 2, 'מותאם אישית', 'Custom Business', '✨', '#4f46e5',
 '{"labels":{"site":"אתר / יעד","sites":"אתרים","allSites":"כל האתרים","task":"משימה","tasks":"משימות","worker":"איש צוות","requester":"מזמין עבודה","manager":"מנהל","items":"ציוד ופריטים"},"statuses":{"פתוחה":{"label":"פתוחה","icon":"⏳"},"בטיפול":{"label":"בביצוע","icon":"⚡"},"ממתין לחלק":{"label":"ממתין לציוד","icon":"📦"},"טופלה":{"label":"הושלם","icon":"✅"}},"photos":{"before":"תיעוד לפני","after":"תיעוד אחרי"},"categories":["כללי","דחוף","שירות","ביקורת","ציוד"]}'::jsonb)
ON CONFLICT (id) DO UPDATE SET
  version = EXCLUDED.version,
  name_he = EXCLUDED.name_he,
  name_en = EXCLUDED.name_en,
  icon = EXCLUDED.icon,
  default_color = EXCLUDED.default_color,
  config = EXCLUDED.config,
  updated_at = now();

-- 10. הפעלת סנכרון חי (Realtime)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'tickets'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.tickets;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'app_config'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.app_config;
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';

-- =====================================================================
-- דוגמה ליצירת קוד הפעלה ידני (הסר -- והרץ כשאתה מוכר מנוי ישירות):
-- INSERT INTO public.activation_codes (code, plan, duration_days, max_uses, notes)
-- VALUES ('MO-BIZ-2026-001', 'business', 30, 1, 'לקוח ראשון');
-- =====================================================================
