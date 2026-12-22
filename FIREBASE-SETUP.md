# BITJ Firebase and Student Passcode Setup

## Existing portal authentication
- Teacher sign-in uses Firebase Authentication (Email/Password).
- Teacher records are read from Firestore `staff/{uid}`.
- Teacher accounts must have `role: "teacher"`, `status: "active"`, and a matching `uid`.
- The teacher's `classAssigned` (or `className`) determines which class passcode they may manage.
- Keep both existing school-owner accounts and their privileges unchanged.

## Student class passcodes
The Teacher Portal now includes a **Class passcode** control. A teacher can set/change or disable the passcode for their assigned class only. Students enter the class name and passcode at `/student-portal.html`.

Passcodes are HMAC-hashed on the server and are never returned to the browser or stored in public HTML. Incorrect attempts are rate-limited. Successful access creates an eight-hour HttpOnly session cookie. Disabling a class passcode invalidates existing student sessions on their next session check.

The passcode is a shared class access gate, not an individual student identity or a replacement for a future student account system. Student grades, attendance, assignments and personal records are not exposed by this initial access page.

## Required Vercel environment variables
In Vercel → BITJ project → Settings → Environment Variables, add these variables for **Production**:

1. `FIREBASE_SERVICE_ACCOUNT_JSON` — the complete JSON contents of a dedicated Google Cloud service-account key for the same Firebase project. The service account needs permission to verify Firebase Authentication ID tokens and read/write the Firestore collections used by this API (`staff`, `classAccess`, and `studentAccessAttempts`). Never put this JSON in GitHub, website code, or chat.
2. `STUDENT_PASSCODE_SECRET` — a randomly generated secret of at least 32 bytes, used to hash class passcodes and rate-limit identifiers.
3. `STUDENT_ACCESS_SECRET` — a separate randomly generated secret of at least 32 bytes, used to sign student access sessions. Do not reuse the passcode secret.

Generate the two secrets independently with a cryptographically secure password generator. Store them in a password manager. Do not share them with students or teachers.

After adding the variables, redeploy the project so the serverless API receives them. The repository includes the `firebase-admin` dependency in `package.json`; Vercel installs it during deployment.

## Firestore
The API uses the Firebase Admin SDK on the server. Admin SDK access bypasses Firestore Security Rules, so service-account permissions and server-side authorization are critical. Do not add public read access to `classAccess` or `studentAccessAttempts`. The existing catch-all deny rule should remain in place.

The teacher API checks the Firebase ID token and independently reads the teacher's active staff record and assigned class before allowing passcode changes. No change to the two owner UIDs or existing owner access is required.

## Test checklist
1. Add the three Vercel environment variables and redeploy.
2. Sign in as an active teacher with a class assignment.
3. Set a 6–12 character alphanumeric passcode in Teacher Portal.
4. Open `/student-portal.html` and enter the exact class name and passcode.
5. Confirm an incorrect passcode is rejected.
6. Disable the passcode from the teacher account and confirm a student session is rejected on refresh.
7. Confirm a teacher cannot manage a different class by changing the browser request.

## Student privacy and future work
The current student page verifies class access only. Before adding private student records, results, attendance, parent links or messaging, create individual student/guardian identities and enforce record-level authorization. Do not treat a shared class passcode as proof of a particular child's identity.
