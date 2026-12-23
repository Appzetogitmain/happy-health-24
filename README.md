# Happy Health 24

Healthcare marketplace for Globalize Healthcare Pvt. Ltd., Vadodara. Patients book doctors, medicines, lab tests, ambulances and other care; partners and riders serve them.

| Folder | What it is | State |
|---|---|---|
| `user apk/` | User app, React Native (Android, iOS) | All 21 SOW modules on sample data. See `user apk/README.md` |
| `shared/` | Theme, components, images and translations used by every app | In use |
| `vendor apk/` | Partner app | Not started |
| `rider apk/` | Rider app | Not started |
| `frontend/` | Web portals and admin panel | Not started |
| `backend/` | Express and MongoDB API | Not started |
| `docs/` | SOWs, project context, screen map, client questions, design files | |

Start with `docs/PROJECT-CONTEXT.md`.

## Builds

Android builds run on the team App Builder server, not on a PC. Each download is re-signed with the Happy Health 24 upload key (`npm run sign` in `user apk/`). The key and its passwords are not in this repository.
