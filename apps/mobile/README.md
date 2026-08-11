# HCM Mobile (Flutter)

This app is only partially scaffolded because the Flutter SDK is not installed on the machine that
bootstrapped this repo. `pubspec.yaml` and everything under `lib/` are hand-written and should be
valid Dart, but **none of it has been run** — no `flutter analyze`, no `flutter test`, no device or
simulator check. The native `ios/` and `android/` project folders, which only `flutter create` can
generate correctly, don't exist yet either. Treat this the way you'd treat unreviewed code from a
contributor who couldn't run it themselves.

## What's here

- `lib/services/api_client.dart` — the only place that calls the API. Login, token storage
  (`flutter_secure_storage`), and `GET /employees/me`. Mirrors `apps/ess/src/lib/api.ts`.
- `lib/models/employee.dart` — mirrors the `MyEmployee` shape from the ESS client.
- `lib/screens/login_screen.dart`, `lib/screens/profile_screen.dart` — the same login → my-profile
  flow as ESS, mirrored screen-for-screen so the three clients stay conceptually identical even
  though nothing but the API contract is actually shared code between them.
- `lib/main.dart` — checks secure storage for a token on startup and routes to login or profile.

`API_URL` defaults to `http://localhost:3000/api/v1`, which only reaches the API from an iOS
simulator. Android emulators need `10.0.2.2` instead of `localhost`; physical devices need the
host machine's real IP. Override at run time: `flutter run --dart-define=API_URL=http://10.0.2.2:3000/api/v1`.

## To finish scaffolding

On a machine with the Flutter SDK installed:

```bash
cd apps/mobile
flutter create . --org com.<yourcompany>.hcm --project-name hcm_mobile --platforms ios,android
flutter pub get
flutter analyze
flutter test
```

`flutter create` fills in `ios/` and `android/` without touching anything already in `lib/` or
`pubspec.yaml`. Run `analyze`/`test` immediately after — the code above has not been checked by a
Dart compiler yet, so treat the first run as a real review, not a formality.

## Why it's not done automatically

`flutter create` needs the actual Flutter SDK (not just Dart) to generate Xcode/Gradle project
files correctly — that's not something worth hand-authoring or faking. The CI workflow
(`.github/workflows/ci.yml`) runs `flutter create` + `analyze` + `test` on a GitHub-hosted runner
that does have the SDK, so mobile CI will catch real problems here even before this is set up
locally — but until that first CI run (or a local one) goes green, nothing in `lib/` should be
assumed correct.

## Once scaffolded

- Auth and all data access go through `apps/api` — no direct database or third-party calls from
  the app.
- `integration_test/` (added by `flutter create`) is where Patrol/`integration_test` E2E specs live,
  mirroring the Playwright coverage on the web apps.
