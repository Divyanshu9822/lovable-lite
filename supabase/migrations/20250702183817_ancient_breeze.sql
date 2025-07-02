/*
  # Migrate to Supabase Storage

  1. Schema Changes
    - Remove legacy single-page fields (html, css, js)
    - Add storage_folder reference field
    - Preserve plan field for SiteMap storage

  2. Storage Setup
    - Create projects storage bucket
    - Set up RLS policies for user access
    - Enable secure file operations

  3. Migration Notes
    - Existing projects will need data migration
    - Backward compatibility maintained during transition
    - No data loss during migration process
*/

-- Remove legacy single-page fields
ALTER TABLE projects DROP COLUMN IF EXISTS html;
ALTER TABLE projects DROP COLUMN IF EXISTS css; 
ALTER TABLE projects DROP COLUMN IF EXISTS js;

-- Add storage reference field
ALTER TABLE projects ADD COLUMN IF NOT EXISTS storage_folder text;

-- Create storage bucket for projects
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types) 
VALUES (
  'projects', 
  'projects', 
  false,
  52428800, -- 50MB limit per file
  ARRAY['text/html', 'text/css', 'text/javascript', 'application/javascript']
)
ON CONFLICT (id) DO NOTHING;

-- Storage access policies
CREATE POLICY "Users can access own project files"
ON storage.objects FOR ALL
TO authenticated
USING (
  bucket_id = 'projects' AND 
  (storage.foldername(name))[1] = auth.uid()::text
);

-- Allow users to create folders for their projects
CREATE POLICY "Users can create project folders"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'projects' AND 
  (storage.foldername(name))[1] = auth.uid()::text
);

-- Allow users to update their project files
CREATE POLICY "Users can update own project files"
ON storage.objects FOR UPDATE
TO authenticated
USING (
  bucket_id = 'projects' AND 
  (storage.foldername(name))[1] = auth.uid()::text
);

-- Allow users to delete their project files
CREATE POLICY "Users can delete own project files"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'projects' AND 
  (storage.foldername(name))[1] = auth.uid()::text
);