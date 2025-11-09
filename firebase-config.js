/**
 * @file This file contains the Firebase configuration for the Twenty-Five Square Game.
 * It is crucial to replace the placeholder values with your actual Firebase project's configuration.
 */

/**
 * Firebase configuration object.
 *
 * @remarks
 * IMPORTANT: Replace the values below with your own Firebase project's configuration.
 * You can find this information in your Firebase project console.
 *
 * @property {string} apiKey - The API key for your Firebase project.
 * @property {string} authDomain - The domain for Firebase Authentication.
 * @property {string} projectId - The ID of your Firebase project.
 * @property {string} storageBucket - The name of your Firebase Storage bucket.
 * @property {string} messagingSenderId - The sender ID for Firebase Cloud Messaging.
 * @property {string} appId - The ID of your Firebase app.
 * @property {string} measurementId - The ID for Google Analytics.
 */
const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_AUTH_DOMAIN",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_STORAGE_BUCKET",
  messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
  appId: "YOUR_APP_ID",
  measurementId: "YOUR_MEASUREMENT_ID"
};

/**
 * A general identifier for your application, used to namespace your data in Firestore.
 * You can set this to any unique string for your app.
 * @type {string}
 */
const appId = "twenty-five-square-game";

export { firebaseConfig, appId };