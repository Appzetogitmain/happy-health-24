# Happy Health 24

Healthcare marketplace for Globalize Healthcare Pvt. Ltd., Vadodara. Patients book doctors, medicines, lab tests, ambulances and other care; partners and riders serve them.

| Folder | What it is | State |
|---|---|---|
| `user apk/` | User app, React Native (Android, iOS) | All 21 SOW modules on sample data. See `user apk/README.md` |
| `user apk expo/` | The same User app on Expo (SDK 58) | Converted. Tests and Android bundle pass; not yet tried on a phone. See `user apk expo/README.md` |
| `shared/` | Theme, components, images and translations used by every app | In use |
| `apps/partner/` | Partner app (Expo) | Release 1 screens on sample data. See `apps/README.md` |
| `apps/rider/` | Rider app (Expo) | Release 1 screens on sample data. See `apps/README.md` |
| `frontend/` | Web portals and admin panel | Not started |
| `backend/` | Express and MongoDB API | Not started |
| `docs/` | SOWs, project context, screen map, client questions, design files | |

Start with `docs/PROJECT-CONTEXT.md`.

## Builds

Android builds run on the team App Builder server, not on a PC. Each download is re-signed with the Happy Health 24 upload key (`npm run sign` in `user apk/`). The key and its passwords are not in this repository.
