// Fill these in after completing the Azure AD app registration (see README.md).
export const msalConfig = {
  auth: {
    // Application (client) ID from Azure Portal → App registrations → your app → Overview.
    clientId: "REPLACE_WITH_CLIENT_ID",
    // "consumers" restricts sign-in to personal Microsoft accounts (matches a
    // personal OneDrive). Do not change unless you also change the app
    // registration's supported account types.
    authority: "https://login.microsoftonline.com/consumers",
    redirectUri: window.location.origin + window.location.pathname,
    postLogoutRedirectUri: window.location.origin + window.location.pathname,
  },
  cache: {
    // localStorage (not sessionStorage) so sign-in survives relaunching the
    // app from an iPhone home-screen icon, which iOS treats as a fresh
    // browsing session each time.
    cacheLocation: "localStorage",
    storeAuthStateInCookie: false,
  },
};

export const graphScopes = ["Files.ReadWrite", "User.Read", "offline_access"];

// Folder path (relative to OneDrive root) where the app's data files live.
// Visible/browsable normally in OneDrive, not hidden in a special app folder.
export const dataFolderPath = "Apps/ClientBillingApp/data";
