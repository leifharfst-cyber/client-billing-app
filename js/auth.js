import { msalConfig, graphScopes } from "./config.js";

let msalInstance = null;
let activeAccount = null;

async function getInstance() {
  if (msalInstance) return msalInstance;
  msalInstance = new msal.PublicClientApplication(msalConfig);
  await msalInstance.initialize();
  return msalInstance;
}

// Call once on every page load before anything else touches auth. Completes
// the round-trip if we just came back from the Microsoft sign-in page.
export async function initAuth() {
  const instance = await getInstance();
  const result = await instance.handleRedirectPromise();
  if (result && result.account) {
    activeAccount = result.account;
  } else {
    activeAccount = instance.getAllAccounts()[0] || null;
  }
  if (activeAccount) instance.setActiveAccount(activeAccount);
  return activeAccount;
}

export function isSignedIn() {
  return !!activeAccount;
}

export function currentAccount() {
  return activeAccount;
}

export async function signIn() {
  const instance = await getInstance();
  await instance.loginRedirect({ scopes: graphScopes });
}

export async function signOut() {
  const instance = await getInstance();
  await instance.logoutRedirect({ account: activeAccount });
}

// Returns a valid Graph access token, refreshing silently when possible and
// only bouncing to the sign-in page when the session has truly expired.
export async function getGraphToken() {
  const instance = await getInstance();
  if (!activeAccount) throw new Error("Not signed in");
  try {
    const result = await instance.acquireTokenSilent({ scopes: graphScopes, account: activeAccount });
    return result.accessToken;
  } catch (err) {
    if (err instanceof msal.InteractionRequiredAuthError) {
      await instance.acquireTokenRedirect({ scopes: graphScopes, account: activeAccount });
      return new Promise(() => {}); // page is navigating away
    }
    throw err;
  }
}
