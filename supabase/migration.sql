-- ============================================
-- LoanBook Pro - Database Setup
-- Run this in Supabase SQL Editor
-- ============================================

-- 1. LOANS TABLE
CREATE TABLE IF NOT EXISTS loans (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT DEFAULT '',
  address TEXT DEFAULT '',
  date DATE NOT NULL,
  due_date DATE,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  rate NUMERIC(5, 2) NOT NULL CHECK (rate >= 0),
  interest_type TEXT NOT NULL DEFAULT 'monthly' CHECK (interest_type IN ('daily', 'monthly', 'yearly')),
  category TEXT DEFAULT 'Personal',
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE
);

-- 2. PAYMENTS TABLE
CREATE TABLE IF NOT EXISTS payments (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  loan_id UUID NOT NULL REFERENCES loans(id) ON DELETE CASCADE,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  date DATE NOT NULL,
  note TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE
);

-- 3. INDEXES
CREATE INDEX IF NOT EXISTS idx_loans_user ON loans(user_id);
CREATE INDEX IF NOT EXISTS idx_loans_date ON loans(date DESC);
CREATE INDEX IF NOT EXISTS idx_pay_loan ON payments(loan_id);
CREATE INDEX IF NOT EXISTS idx_pay_user ON payments(user_id);

-- 4. AUTO UPDATE updated_at
CREATE OR REPLACE FUNCTION update_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS loans_timestamp ON loans;
CREATE TRIGGER loans_timestamp
  BEFORE UPDATE ON loans
  FOR EACH ROW EXECUTE FUNCTION update_timestamp();

-- 5. ROW LEVEL SECURITY
ALTER TABLE loans ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "loans_select" ON loans;
DROP POLICY IF EXISTS "loans_insert" ON loans;
DROP POLICY IF EXISTS "loans_update" ON loans;
DROP POLICY IF EXISTS "loans_delete" ON loans;
DROP POLICY IF EXISTS "payments_select" ON payments;
DROP POLICY IF EXISTS "payments_insert" ON payments;
DROP POLICY IF EXISTS "payments_update" ON payments;
DROP POLICY IF EXISTS "payments_delete" ON payments;

CREATE POLICY "loans_select" ON loans FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "loans_insert" ON loans FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "loans_update" ON loans FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "loans_delete" ON loans FOR DELETE USING (auth.uid() = user_id);

CREATE POLICY "payments_select" ON payments FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "payments_insert" ON payments FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "payments_update" ON payments FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "payments_delete" ON payments FOR DELETE USING (auth.uid() = user_id);
