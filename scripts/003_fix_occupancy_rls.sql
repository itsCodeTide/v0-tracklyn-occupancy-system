-- Allow authenticated users to update occupancy for check-in/check-out
CREATE POLICY "Authenticated users can update occupancy" ON occupancy 
  FOR UPDATE USING (auth.uid() IS NOT NULL);

-- Allow insert for initial setup (if needed)
CREATE POLICY "Admin can insert occupancy" ON occupancy 
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'
    )
  );
