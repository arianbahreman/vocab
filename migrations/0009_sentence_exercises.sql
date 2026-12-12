-- Sentence Maker: exercises, references, and user attempts

-- ─── sentence_exercises ──────────────────────────────────────────

CREATE TABLE sentence_exercises (
  id              UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  source_lang     TEXT NOT NULL CHECK (source_lang IN ('fa', 'en')),
  target_lang     TEXT NOT NULL CHECK (target_lang IN ('en', 'fr')),
  source_text     TEXT NOT NULL CHECK (char_length(btrim(source_text)) > 0),
  instruction     TEXT,
  level           TEXT NOT NULL DEFAULT 'intermediate'
                  CHECK (level IN ('elementary', 'intermediate', 'advanced')),
  category        TEXT NOT NULL DEFAULT 'other',
  tags            TEXT[] NOT NULL DEFAULT '{}',
  grammar_targets TEXT[] NOT NULL DEFAULT '{}',
  checker_config  JSONB NOT NULL DEFAULT '{}',
  status          TEXT NOT NULL DEFAULT 'draft'
                  CHECK (status IN ('draft', 'published', 'archived')),
  created_by      UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (
    (source_lang = 'fa' AND target_lang IN ('en', 'fr'))
    OR (source_lang = 'en' AND target_lang = 'fr')
  )
);

CREATE INDEX idx_sentence_exercises_published
  ON sentence_exercises (source_lang, target_lang, level, status)
  WHERE status = 'published';

-- ─── sentence_references ─────────────────────────────────────────

CREATE TABLE sentence_references (
  id              UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  exercise_id     UUID NOT NULL REFERENCES sentence_exercises(id)
                  ON DELETE CASCADE,
  target_text     TEXT NOT NULL CHECK (char_length(btrim(target_text)) > 0),
  normalized_text TEXT NOT NULL,
  is_primary      BOOLEAN NOT NULL DEFAULT false,
  notes           TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (exercise_id, normalized_text)
);

CREATE INDEX idx_sentence_references_exercise
  ON sentence_references (exercise_id);

-- ─── user_sentence_attempts ──────────────────────────────────────

CREATE TABLE user_sentence_attempts (
  id                   UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id              UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  exercise_id          UUID NOT NULL REFERENCES sentence_exercises(id),
  matched_reference_id UUID REFERENCES sentence_references(id) ON DELETE SET NULL,
  user_answer          TEXT NOT NULL CHECK (char_length(btrim(user_answer)) > 0),
  score                SMALLINT NOT NULL CHECK (score BETWEEN 0 AND 100),
  verdict              TEXT NOT NULL
                       CHECK (verdict IN ('accepted', 'needs_revision', 'review')),
  feedback             JSONB NOT NULL,
  checker_version      TEXT NOT NULL,
  request_id           TEXT,
  completed_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_user_sentence_attempts_user
  ON user_sentence_attempts (user_id, completed_at DESC);

CREATE UNIQUE INDEX idx_user_sentence_attempts_request
  ON user_sentence_attempts (request_id)
  WHERE request_id IS NOT NULL;

-- ─── updated_at trigger ───────────────────────────────────────────

CREATE OR REPLACE FUNCTION update_sentence_exercises_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_sentence_exercises_updated_at
  BEFORE UPDATE ON sentence_exercises
  FOR EACH ROW
  EXECUTE FUNCTION update_sentence_exercises_updated_at();

-- ─── RLS ──────────────────────────────────────────────────────────

ALTER TABLE sentence_exercises ENABLE ROW LEVEL SECURITY;
ALTER TABLE sentence_references ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_sentence_attempts ENABLE ROW LEVEL SECURITY;

-- Everyone can read published exercises
CREATE POLICY "Anyone can read published exercises"
  ON sentence_exercises
  FOR SELECT
  USING (status = 'published');

-- Only admins can insert/update/delete exercises
CREATE POLICY "Admins can insert exercises"
  ON sentence_exercises
  FOR INSERT
  WITH CHECK (
    (SELECT raw_user_meta_data->>'role' FROM auth.users WHERE id = auth.uid()) = 'admin'
  );

CREATE POLICY "Admins can update exercises"
  ON sentence_exercises
  FOR UPDATE
  USING (
    (SELECT raw_user_meta_data->>'role' FROM auth.users WHERE id = auth.uid()) = 'admin'
  );

CREATE POLICY "Admins can delete exercises"
  ON sentence_exercises
  FOR DELETE
  USING (
    (SELECT raw_user_meta_data->>'role' FROM auth.users WHERE id = auth.uid()) = 'admin'
  );

-- References are readable by authenticated users alongside their exercise
CREATE POLICY "Anyone can read references"
  ON sentence_references
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM sentence_exercises e
      WHERE e.id = exercise_id AND e.status = 'published'
    )
  );

CREATE POLICY "Admins can insert references"
  ON sentence_references
  FOR INSERT
  WITH CHECK (
    (SELECT raw_user_meta_data->>'role' FROM auth.users WHERE id = auth.uid()) = 'admin'
  );

CREATE POLICY "Admins can update references"
  ON sentence_references
  FOR UPDATE
  USING (
    (SELECT raw_user_meta_data->>'role' FROM auth.users WHERE id = auth.uid()) = 'admin'
  );

CREATE POLICY "Admins can delete references"
  ON sentence_references
  FOR DELETE
  USING (
    (SELECT raw_user_meta_data->>'role' FROM auth.users WHERE id = auth.uid()) = 'admin'
  );

-- Users can only read/insert their own attempts
CREATE POLICY "Users can read own attempts"
  ON user_sentence_attempts
  FOR SELECT
  USING (user_id = auth.uid());

CREATE POLICY "Users can insert own attempts"
  ON user_sentence_attempts
  FOR INSERT
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Admins can read all attempts"
  ON user_sentence_attempts
  FOR SELECT
  USING (
    (SELECT raw_user_meta_data->>'role' FROM auth.users WHERE id = auth.uid()) = 'admin'
  );
