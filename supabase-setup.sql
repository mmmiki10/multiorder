-- =====================================================================
-- MultiOrder Global • Multi-Tenant Supabase Setup (v2.0)
-- הרץ סקריפט זה ב-SQL Editor של פרויקט Supabase שלך (בטוח להרצה חוזרת)
-- =====================================================================

-- 1. טבלת תבניות תחומים גלובלית (עדכון כאן חל על כולם בלי לדרוס נתוני לקוחות)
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

-- 3. טבלת משימות / קריאות / משלוחים — מבודדת לפי organization_id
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

-- 4. טבלת הגדרות ונתוני הארגון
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

-- 5. פונקציית הצטרפות לפי קוד הזמנה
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

-- 7. אחסון קבצים בענן (לוגואים ותמונות) מופרד לפי organization_id
INSERT INTO storage.buckets (id, name, public)
VALUES ('org-assets', 'org-assets', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "mo_assets_select" ON storage.objects;
CREATE POLICY "mo_assets_select" ON storage.objects FOR SELECT USING (bucket_id = 'org-assets');

DROP POLICY IF EXISTS "mo_assets_insert" ON storage.objects;
CREATE POLICY "mo_assets_insert" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'org-assets');

DROP POLICY IF EXISTS "mo_assets_update" ON storage.objects;
CREATE POLICY "mo_assets_update" ON storage.objects FOR UPDATE USING (bucket_id = 'org-assets');

-- 8. עדכון 6 תבניות התחומים (v2: מילון מושגים, סטטוסים ותיעוד צילומים מלא לכל תחום)
INSERT INTO public.industry_templates (id, version, name_he, name_en, icon, default_color, config)
VALUES
('delivery', 2, 'שליחויות והפצה', 'Deliveries & Logistics', '📦', '#d97706',
 '{"labels":{"site":"יעד / לקוח","sites":"יעדים","allSites":"כל היעדים","task":"משלוח","tasks":"משלוחים","worker":"שליח","requester":"מוקד / שולח","manager":"סדרן הפצה","items":"חבילות וציוד הפצה"},"statuses":{"פתוחה":{"label":"ממתין לאיסוף","icon":"📦"},"בטיפול":{"label":"בדרך ליעד","icon":"🚚"},"ממתין לחלק":{"label":"ממתין לתיאום","icon":"📞"},"טופלה":{"label":"נמסר","icon":"✅"}},"photos":{"before":"צילום איסוף","after":"הוכחת מסירה"},"categories":["משלוח רגיל","משלוח אקספרס","שביר / מיוחד","איסוף והחזרה","מסמכים","כללי"]}'::jsonb),
('cleaning', 2, 'ניקיון ואחזקה', 'Cleaning Services', '🧹', '#0284c7',
 '{"labels":{"site":"נכס / משרד","sites":"נכסים","allSites":"כל הנכסים","task":"משימת ניקיון","tasks":"משימות ניקיון","worker":"עובד/ת ניקיון","requester":"אחראי נכס","manager":"מנהל עבודה","items":"חומרי ניקוי וציוד"},"statuses":{"פתוחה":{"label":"ממתין","icon":"⏳"},"בטיפול":{"label":"בניקיון","icon":"🧹"},"ממתין לחלק":{"label":"חסר חומר","icon":"🧴"},"טופלה":{"label":"הושלם","icon":"✅"}},"photos":{"before":"מצב לפני ניקיון","after":"אישור אחרי ניקיון"},"categories":["ניקיון שוטף","פוליש והברקה","חלונות וזכוכיות","חיטוי וחדרי רחצה","ניקיון אחרי שיפוץ","כללי"]}'::jsonb),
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

-- 9. הפעלת סנכרון חי (Realtime)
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
