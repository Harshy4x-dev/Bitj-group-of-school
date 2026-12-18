# BITJ Firebase Setup (Owner Portal)

This repository currently contains a visual portal/admin preview. The owner login form is not authenticated yet and does not save or transmit the entered passcode.

## Required Firebase setup
1. Create or select a Firebase project for BITJ Group of Schools.
2. Register a Web app in Firebase Project Settings.
3. Enable **Authentication → Email/Password**.
4. Create the owner account with the school's official email: `btgroupofschools01@gmail.com`.
5. Add Firestore Database only after the school's data categories and access rules have been reviewed.
6. Provide the Firebase Web app configuration values (apiKey, authDomain, projectId, appId and any other fields Firebase supplies). These web configuration values identify the project; never provide service-account private keys or Admin SDK secrets in chat or website code.
7. Securely grant owner privileges using server-controlled custom claims or an equally protected provisioning workflow. Do not rely on a client-side email comparison alone.
8. Test access and Firestore rules with non-owner accounts before putting real student or staff data online.

## Owner passcode
The owner-selected initial passcode is managed as the Firebase Authentication account password. It must be set directly in Firebase's account creation/reset flow; it is not embedded in this repository.

## Current status
- `owner-login.html`: interface preview only
- `portal-admin.html`: dashboard preview only
- Firebase Authentication: not configured in this repository
- Firestore data and rules: not connected
- Real school records: not stored by these pages

## Student privacy
Student records, results, attendance, staff details and fee information are sensitive. Do not launch those modules with real data until authentication, role permissions, database rules, backups and school approval are in place.
