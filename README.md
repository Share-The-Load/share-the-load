# Share the Load

Share the Load lets a household reserve a shared laundry room. The mobile app uses Expo, React Native, React Navigation and Zustand. It started from Infinite Red’s Ignite boilerplate. Shared controls live in `app/components` and light and dark colors live in `app/theme`.

## Using 2.2.0

- In **Profile → Weekly hours**, tap a day to change its hours or turn it off. You can apply the same setting to weekdays, weekends or every day. Each load must finish within the window in your phone’s time zone.
- On **Home**, check availability, filter by **My loads**, or tap **Schedule a load**. Add a load and select **Choose time** to see openings. Automatic scheduling starts tomorrow unless you include today.
- Tap **Reschedule** on a future booking to move it. If another person takes that time first, the original booking stays in place.
- **Profile → Reminders** lets you choose alerts 15 minutes before a load, at its start and at its end. Alerts are local to this phone and off by default. The app schedules the nearest 60 alerts and updates them when it syncs the calendar. Changes from another device need a refresh. Delivery timing depends on the OS.
- **Profile → Appearance** defaults to the system setting. Light and dark overrides are saved on this phone.

## Development

Use Node 22.13+ and Yarn Classic. Install dependencies with `yarn install --frozen-lockfile`. For local iOS builds, run `pod install` from `ios` on macOS after installing dependencies. Build with `yarn ios` or `yarn android`. Use `yarn start` for subsequent Metro sessions.

Development defaults to `http://localhost:3000/sharetheload`. To use a test server or a physical phone, set `EXPO_PUBLIC_API_URL` in `.env.local` to a reachable URL including `/sharetheload` and restart Metro. Production defaults to `https://api.strousetechnologies.com/sharetheload`. Never put credentials in Expo public variables.

Run `yarn typecheck` and `yarn test`. The Node tests use mocked native modules. Check both bundles with `npx expo export --platform ios --platform android`.

## Dependency updates

Keep React aligned with the renderer bundled in React Native. Run `npx expo install --check` after SDK updates. The Yarn resolutions in `package.json` address advisories in Expo’s glob matching and CLI validation tools, plus the version checks in Reanimated and Worklets. Yarn warns because these fixes fall outside the upstream ranges. Recheck the overrides when updating those packages and remove them when upstream supports patched versions.

## Release checklist

1. Deploy the [shared API migration](https://github.com/brett-strouse/strousetechnologies-api/pull/4) first. Follow the backend guide in `docs/sharetheload.md`. Check health, test a delivered reset link and keep the previous hostname available to older clients.
2. Build new binaries for both platforms. Secure storage, haptics, system appearance and notifications require native modules. EAS manages build numbers remotely.
3. Upgrade a signed-in device and check token migration, offline launch, retry and logout. Check both palettes, larger text, and system appearance changes.
4. Test 10 AM–9 PM hours, a disabled day, manual and automatic booking, and a competing reservation from another device. Verify reminders after moving, canceling and signing out, including when notification permission is denied.
