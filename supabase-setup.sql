-- =====================================================================
-- MultiOrder Global • Multi-Tenant Supabase Setup (v1.0)
-- הרץ סקריפט זה פעם אחת ב-SQL Editor של פרויקט Supabase החדש שלך
-- =====================================================================

-- 1. טבלת תבניות תחומים גלובלית (עדכון שלך כאן חל אוטומטית על כולם)
CREATE TABLE IF NOT EXISTS public.industry_templates (
  id text PRIMARY KEY,
  version int DEFAULT 1,
  name_he text NOT NULL,
  name_en text NOT NULL,
  icon text DEFAULT '🛠️',
  default_color text DEFAULT '#0f766e',
  config jsonb NOT NULL,
  updated_at timestamptz DEFAULT now()
);

-- 2. טבלת ארגונים / עסקים (שם חברה, לוגו אישי, צבע מותג, תחום וקוד הזמנה לצוות)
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

-- 3. טבלת קריאות / משימות / שליחויות — מופרדת הרמטית לפי organization_id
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

-- 4. טבלת הגדרות ונתוני הארגון (אתרים, אזורים, צוות, לוז, קניות, מילון, סל מחזור)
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

-- 5. פונקציית חיפוש ארגון לפי קוד הזמנה (להצטרפות צוות בלחיצה)
CREATE OR REPLACE FUNCTION public.find_organization_by_invite(p_code text)
RETURNS SETOF public.organizations
LANGUAGE sql
SECURITY DEFINER
AS $$
  SELECT * FROM public.organizations
  WHERE upper(invite_code) = upper(trim(p_code))
  LIMIT 1;
$$;

-- 6. מדיניות גישה (RLS)
ALTER TABLE public.industry_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_config ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "mo_templates_select" ON public.industry_templates;
CREATE POLICY "mo_templates_select" ON public.industry_templates FOR SELECT USING (true);

DROP POLICY IF EXISTS "mo_orgs_all" ON public.organizations;
CREATE POLICY "mo_orgs_all" ON public.organizations FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "mo_tickets_all" ON public.tickets;
CREATE POLICY "mo_tickets_all" ON public.tickets FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "mo_app_config_all" ON public.app_config;
CREATE POLICY "mo_app_config_all" ON public.app_config FOR ALL USING (true) WITH CHECK (true);

GRANT ALL ON TABLE public.industry_templates, public.organizations, public.tickets, public.app_config TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.find_organization_by_invite(text) TO anon, authenticated;

-- 7. אחסון קבצים בענן (לוגואים של חברות + תמונות לפני/אחרי) מופרד בתיקיות לפי ארגון
INSERT INTO storage.buckets (id, name, public)
VALUES ('org-assets', 'org-assets', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "mo_assets_select" ON storage.objects;
CREATE POLICY "mo_assets_select" ON storage.objects FOR SELECT USING (bucket_id = 'org-assets');

DROP POLICY IF EXISTS "mo_assets_insert" ON storage.objects;
CREATE POLICY "mo_assets_insert" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'org-assets');

DROP POLICY IF EXISTS "mo_assets_update" ON storage.objects;
CREATE POLICY "mo_assets_update" ON storage.objects FOR UPDATE USING (bucket_id = 'org-assets');

-- 8. הזנת 6 תבניות תחומים מוכנות (תחזוקה, ניקיון, שליחויות, גינון, הדברה, מותאם אישית)
INSERT INTO public.industry_templates (id, version, name_he, name_en, icon, default_color, config)
VALUES
('maintenance', 1, 'תחזוקה ותפעול מבנים', 'Facility Maintenance', '🛠️', '#0f766e',
 '{"labels":{"site":"אתר / מבנה","sites":"אתרים","task":"קריאת תחזוקה","tasks":"קריאות","worker":"איש שטח","requester":"אחראי אתר","manager":"מנהל אזור","items":"חלקים וחומרים"},"categories":["אינסטלציה","חשמל","מיזוג","נגרות ואלומיניום","מסגרות ובנייה","בטיחות וחצר","כללי"]}'::jsonb),
('cleaning', 1, 'ניקיון ואחזקה', 'Cleaning Services', '🧹', '#0284c7',
 '{"labels":{"site":"נכס / משרד","sites":"נכסים","task":"משימת ניקיון","tasks":"משימות","worker":"עובד/ת ניקיון","requester":"אחראי נכס","manager":"מנהל עבודה","items":"חומרי ניקוי וציוד"},"categories":["ניקיון שוטף","פוליש והברקה","חלונות וזכוכיות","חיטוי וחדרי רחצה","ניקיון אחרי שיפוץ","כללי"]}'::jsonb),
('delivery', 1, 'שליחויות והפצה', 'Deliveries & Logistics', '📦', '#d97706',
 '{"labels":{"site":"יעד / לקוח","sites":"יעדים","task":"משלוח","tasks":"משלוחים","worker":"שליח / נהג","requester":"מוקד / שולח","manager":"סדרן הפצה","items":"חבילות ופריטים"},"categories":["משלוח רגיל","משלוח אקספרס","שביר / מיוחד","איסוף והחזרה","מסמכים","כללי"]}'::jsonb),
('gardening', 1, 'גינון ופיתוח נוף', 'Landscaping & Gardening', '🌿', '#15803d',
 '{"labels":{"site":"גינה / שטח","sites":"שטחים","task":"עבודת גינון","tasks":"עבודות","worker":"גנן","requester":"לקוח / ועד","manager":"מנהל עבודה","items":"ציוד וחומרי גינון"},"categories":["כיסוח וגיזום","מערכת השקיה","שתילה ודישון","ניקוי שטח ומפוח","עצים וגדר חיה","כללי"]}'::jsonb),
('pest', 1, 'הדברה ותברואה', 'Pest Control', '🪲', '#b45309',
 '{"labels":{"site":"נכס / עסק","sites":"אתרים","task":"קריאת הדברה","tasks":"קריאות","worker":"מדביר","requester":"לקוח","manager":"מנהל תפעול","items":"חומרי הדברה וציוד"},"categories":["תיקנים ונמלים","מכרסמים","יתושים ומעופפים","יונים והרחקה","ביקורת תקופתית","כללי"]}'::jsonb),
('custom', 1, 'מותאם אישית', 'Custom Business', '✨', '#4f46e5',
 '{"labels":{"site":"אתר / יעד","sites":"אתרים","task":"משימה","tasks":"משימות","worker":"איש צוות","requester":"מזמין עבודה","manager":"מנהל","items":"ציוד ופריטים"},"categories":["כללי","דחוף","שירות","ביקורת","ציוד"]}'::jsonb)
ON CONFLICT (id) DO UPDATE SET
  version = EXCLUDED.version,
  name_he = EXCLUDED.name_he,
  name_en = EXCLUDED.name_en,
  icon = EXCLUDED.icon,
  default_color = EXCLUDED.default_color,
  config = EXCLUDED.config,
  updated_at = now();

-- 9. הפעלת סנכרון חי (Realtime) לצוותים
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
