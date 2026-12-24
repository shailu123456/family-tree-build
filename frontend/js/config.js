/*
 * API configuration for the frontend.
 *
 * LOCAL DEMO
 *   Keep localApiBaseUrl as http://localhost:8080/api and start the backend.
 *
 * VERCEL + HOSTED BACKEND
 *   1. Deploy the backend and copy its public URL.
 *   2. Set productionApiBaseUrl to "<backend-url>/api".
 *   3. Commit and deploy the frontend again.
 *
 * You can also test another backend without editing this file:
 *   index.html?api=https://your-backend.example.com/api
 * The value is remembered in this browser's localStorage.
 */
window.FAMILY_TREE_CONFIG = {
  localApiBaseUrl: "http://localhost:8080/api",
  productionApiBaseUrl: ""
};
