# Product Guidelines

## UI/UX
- Follow the centralized theme in `constants/theme.ts`.
- Use Haptics (`expo-haptics`) for meaningful interactions (set completion, rest timer, finishing workout).
- Use Modals for focused tasks like exercise selection or device scanning.
- Active workouts should not block navigation; allow users to minimize sessions and return via global banners.
- Use interactive notification actions (Notifee) to allow core workout controls from the system notification area.

## Performance
- Ensure real-time HR updates are efficient.
- Use foreground services for active workouts to ensure background persistence.

## Data Integrity
- Ensure stores are hydrated before critical navigation.
- Validate physiology calculations against established formulas (Karvonen, Keytel).
