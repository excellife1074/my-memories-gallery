MY MEMORIES – SETUP GUIDE

FILES
- index.html
- style.css
- script.js
- supabase_setup.sql

IMPORTANT BEFORE DEPLOYING
1. In Supabase SQL Editor, run supabase_setup.sql once. It extends your existing albums/photos tables with shared-gallery support and replaces the earlier storage policies.
2. In Supabase Dashboard > Project Settings > API Keys, copy the Project URL and Publishable key.
3. Open script.js and replace:
   PASTE_YOUR_SUPABASE_PROJECT_URL
   PASTE_YOUR_SUPABASE_PUBLISHABLE_KEY
4. Do NOT put a secret/service_role key in browser code.
5. In Supabase Authentication settings, configure your Site URL and Redirect URLs to include your Netlify site URL. Enable Email provider. For production, keep email confirmation enabled.
6. Create an account using the website. If email confirmation is enabled, confirm the email before signing in.
7. Upload limits in this starter app are 50 MB per file. Supabase Free storage is limited; check your current plan quota and bandwidth before uploading lots of videos.

SHARED GALLERY
- Sign in as the person who will own the shared space.
- Choose Shared gallery > Create shared space.
- Copy the invite code and send it to other registered users.
- Each invited user creates an account/signs in, enters the code, and joins.
- Members can view shared items. In this starter version, members can upload and favourite shared items; deleting a media record is restricted by the database to the uploader. Shared gallery owner manages membership through invite distribution.

PRIVATE GALLERY
- My private gallery is visible only to the signed-in user.
- Files are stored under that user's Auth ID folder.

GITHUB + NETLIFY
1. Create a GitHub repository, e.g. my-memories-gallery.
2. Upload index.html, style.css and script.js to the repository root.
3. Do not upload passwords, service-role keys, or private credentials.
4. In Netlify, choose Add new site > Import an existing project.
5. Connect GitHub and select the repository.
6. Build command: leave blank. Publish directory: / (repository root).
7. Deploy.
8. In Supabase > Authentication > URL Configuration, set Site URL to your Netlify URL and add:
   https://YOUR-SITE.netlify.app/**
   to Redirect URLs.
9. Test signup, sign-in, private upload, shared space creation, invite joining, and second-device access.

NOTES / CURRENT STARTER LIMITATIONS
- This is a functional starter, not a full commercial media manager.
- Photo/video previews use signed URLs that expire after one hour; refresh the page to create fresh URLs.
- Albums are currently created in the selected gallery. Album rename/delete, bulk upload progress, video transcoding, and admin/member management UI are not included yet.
- The starter assumes the existing albums and photos tables have the columns user_id, name, created_at, file_path, file_name, mime_type, is_favorite, album_id. The SQL file adds visibility and group_id.
- Supabase Realtime must be enabled for the tables; SQL attempts to add them to supabase_realtime publication.
- Always test with non-sensitive sample files before uploading personal photos.
