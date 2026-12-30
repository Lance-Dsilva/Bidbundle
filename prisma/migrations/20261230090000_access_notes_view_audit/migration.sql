-- Each time a Bundleen admin opens one home's access notes, it is recorded (#142).
ALTER TYPE "AdminAuditAction" ADD VALUE IF NOT EXISTS 'hoa_unit_access_notes_viewed';
