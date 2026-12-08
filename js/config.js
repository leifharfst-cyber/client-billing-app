// Microsoft sign-in settings. Fill in the two IDs after the one-time Azure
// app registration (see README.md → "One-time setup"). Until clientId is
// filled in, the app falls back to the local Python server (serve.py) so it
// keeps working on this laptop.
export const clientId = "c1040840-2423-44eb-9463-bf9fa7ec5775";
export const tenantId = "639640a4-e74d-4e76-bddd-8bc8bc687375";

// Folder (relative to the root of your work OneDrive) holding the app's data
// files. This is the same data/ folder that sits next to this app on disk, so
// the existing JSON files are used as-is.
export const dataFolderPath = "Finances/Billing/client-billing-app/data";

export const graphScopes = ["Files.ReadWrite", "User.Read"];

export function isGraphConfigured() {
  return !clientId.startsWith("REPLACE") && !tenantId.startsWith("REPLACE");
}

// Redirect back to the page's folder URL (drop a trailing index.html) so it
// matches the redirect URI registered in Azure exactly.
const appBaseUrl = window.location.origin + window.location.pathname.replace(/index\.html$/, "");

export const msalConfig = {
  auth: {
    clientId,
    authority: `https://login.microsoftonline.com/${tenantId}`,
    redirectUri: appBaseUrl,
    postLogoutRedirectUri: appBaseUrl,
    navigateToLoginRequestUrl: false,
  },
  cache: {
    // localStorage so sign-in survives relaunching from a phone home-screen
    // icon, which iOS treats as a fresh browsing session each time.
    cacheLocation: "localStorage",
  },
};
