import { msalConfig, graphScopes } from "./config.js";

let msalInstance = null;
let activeAccount = null;

async function getInstance() {
  if (msalInstance) return msalInstance;
  msalInstance = new msal.PublicClientApplication(msalConfig);
  await msalInstance.initialize();
  return msalInstance;
}

// Must be called once on every page load, before anything else touches auth.
// Completes the round-trip if we just came back from a loginRedirect().
export async function initAuth() {
  const instance = await getInstance();
  const result = await instance.handleRedirectPromise();
  if (result && result.account) {
    activeAccount = result.account;
    instance.setActiveAccount(result.account);
  } else {
    const accounts = instance.getAllAccounts();
    if (accounts.length > 0) {
      activeAccount = accounts[0];
      instance.setActiveAccount(accounts[0]);
    }
  }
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
  // Page navigates away; nothing runs after this on success.
}

export async function signOut() {
  const instance = await getInstance();
  await instance.logoutRedirect();
}

// Returns a valid Graph access token, refreshing silently when possible.
// Falls back to an interactive redirect only when silent refresh fails
// (e.g. the session truly expired) rather than throwing at the caller.
export async function getGraphToken() {
  const instance = await getInstance();
  if (!activeAccount) {
    throw new Error("Not signed in");
  }
  try {
    const result = await instance.acquireTokenSilent({
      scopes: graphScopes,
      account: activeAccount,
    });
    return result.accessToken;
  } catch (err) {
    if (err instanceof msal.InteractionRequiredAuthError) {
      await instance.acquireTokenRedirect({ scopes: graphScopes, account: activeAccount });
      // Page navigates away.
      return null;
    }
    throw err;
  }
}
