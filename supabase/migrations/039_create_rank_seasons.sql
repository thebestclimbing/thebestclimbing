CREATE TABLE rank_seasons (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  rank_type TEXT NOT NULL CHECK (rank_type IN ('indoor', 'outdoor')),
  year INTEGER NOT NULL,
  half TEXT NOT NULL CHECK (half IN ('spring', 'winter')),
  start_month INTEGER NOT NULL CHECK (start_month BETWEEN 1 AND 12),
  end_month INTEGER NOT NULL CHECK (end_month BETWEEN 1 AND 12 AND end_month >= start_month),
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  UNIQUE (rank_type, year, half)
);

ALTER TABLE rank_seasons ENABLE ROW LEVEL SECURITY;

CREATE POLICY "rank_seasons_select" ON rank_seasons
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "rank_seasons_insert" ON rank_seasons
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
  );

CREATE POLICY "rank_seasons_update" ON rank_seasons
  FOR UPDATE TO authenticated
  USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
  );

CREATE POLICY "rank_seasons_delete" ON rank_seasons
  FOR DELETE TO authenticated
  USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
  );
