# HCM Mobile (Flutter)

This app is only partially scaffolded because the Flutter SDK is not installed on the machine that
bootstrapped this repo. `pubspec.yaml` and `lib/main.dart` are hand-written and valid, but the
native `ios/` and `android/` project folders — which only `flutter create` can generate correctly —
do not exist yet.

## To finish scaffolding

On a machine with the Flutter SDK installed:

```bash
cd apps/mobile
flutter create . --org com.<yourcompany>.hcm --project-name hcm_mobile --platforms ios,android
flutter pub get
```

This fills in `ios/` and `android/` without touching `lib/main.dart` or `pubspec.yaml`.

## Why it's not done automatically

`flutter create` needs the actual Flutter SDK (not just Dart) to generate Xcode/Gradle project
files correctly — that's not something worth hand-authoring or faking. The CI workflow
(`.github/workflows/ci.yml`) runs `flutter create` in this same way on a GitHub-hosted runner that
does have the SDK, so mobile CI will work even before this is done locally.

## Once scaffolded

- Auth and all data access go through `apps/api` — no direct database or third-party calls from
  the app.
- `integration_test/` (added by `flutter create`) is where Patrol/`integration_test` E2E specs live,
  mirroring the Playwright coverage on the web apps.
