-- Multi-level & multiple audio tracks (bab & meeting) support for audio_materials
ALTER TABLE audio_materials MODIFY COLUMN level TEXT NULL;
ALTER TABLE audio_materials ADD COLUMN IF NOT EXISTS audio_items LONGTEXT NULL AFTER audio_url;
