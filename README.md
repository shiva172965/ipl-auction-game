# IPL Auction Arena — Multiplayer starter

A React + Firebase Firestore real-time IPL-style auction game.

## Included
- Create a room with a six-character invite code and shareable URL
- Friends join from another device/browser and choose one of 10 franchises
- ₹150 crore purse for each team
- Live player auction, bids in ₹0.25 crore increments, sold/unsold controls
- Team purse and squad updates sync live across connected clients
- Starter pool of notable all-time IPL players

## Run locally
1. Install Node.js 18+.
2. In this folder run `npm install`.
3. Create a Firebase project at https://console.firebase.google.com.
4. Add a **Web App** in Firebase project settings and copy its config.
5. Enable **Cloud Firestore** (production mode is fine initially).
6. Copy `.env.example` to `.env` and fill in your Firebase values:
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_APP_ID`
7. In Firestore Rules, publish the contents of `firestore.rules` for a quick private-group prototype.
8. Run `npm run dev` and open the local URL shown by Vite.

## Deploy
Run `npm run build`, then deploy the `dist/` folder to Firebase Hosting, Netlify, or Vercel. Add the same `VITE_FIREBASE_*` environment variables to your hosting provider. Add your deployed domain to Firebase Authentication/authorized domains if you later enable sign-in.

## Important security note
This is a playable prototype, not a hardened public-money auction service. The included Firestore rules allow public reads/writes so friends can join without accounts. Anyone who knows a room code could alter room data using developer tools. Before making it public, add Firebase Authentication, restrict Firestore rules, and move bid/sold/host operations into trusted Cloud Functions with server-side validation.

## Customise players
Edit `src/players.js`. Each player has `id`, `name`, `role`, `country`, and `basePrice` (in crore). This is a fan-made player pool, not an official or exhaustive IPL database. Player list and base prices are illustrative.
