# Firebase RTDB Setup (Quick Race Matchmaking Queue — Step 5d-2)

Used **only** as the lightweight Quick Race waiting-list rendezvous on the **Spark free tier** (no credit card required). Actual races stay 100% on **PeerJS P2P**.

## 3-Minute One-Time Setup
1. Open [Firebase Console](https://console.firebase.google.com/) and create a free **Spark** project (e.g. `nitro-highway-racer-x`).
2. Go to **Build → Realtime Database → Create Database** (pick any region, start in locked mode).
3. Open the **Rules** tab, paste the contents of `database.rules.json`, and click **Publish**.
4. Go to **Project Settings → Your apps → Web (`</>`)** to copy the public `firebaseConfig` (and `databaseURL`) when wiring up Abe's `5d-2` PR.
