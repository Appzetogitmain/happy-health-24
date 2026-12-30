# Happy Health 24

Healthcare marketplace for Globalize Healthcare Pvt. Ltd., Vadodara. Patients book doctors, medicines, lab tests, ambulances and other care; partners and riders serve them.

| Folder | What it is | State |
|---|---|---|
| `apps/user/` | User app (Expo) | All 21 SOW modules on sample data. See `apps/user/README.md` |
| `apps/partner/` | Partner app (Expo) | Release 1 screens on sample data. See `apps/README.md` |
| `apps/rider/` | Rider app (Expo) | Release 1 screens on sample data. See `apps/README.md` |
| `packages/mobile-core/` | Login, code check, documents and saved state for Partner and Rider | In use |
| `shared/` | Theme, components, images and translations used by every app | In use |
| `frontend/` | Web portals and admin panel | Shell only |
| `backend/` | Express and MongoDB API | Modular shell; see `backend/README.md` |
| `docs/` | Project context, screen map, client questions, folder plan, brand files | |

Start with `docs/PROJECT-CONTEXT.md`. The SOW PDFs are kept outside this repository.

## Builds

Android builds run on the team App Builder server, not on a PC. Each download is re-signed with the Happy Health 24 upload key (`npm run sign` in `apps/user/`). The key and its passwords are never in this repository.
