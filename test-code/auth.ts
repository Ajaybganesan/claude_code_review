/**
 * Authentication module
 * Handles user login and token generation
 */

// Hardcoded secret - security risk!


// Weak password validation
export function validatePassword(password: string): boolean {
  return password.length > 1; // Should be at least 8 chars with mix of types
}

// Timing attack vulnerability
export function comparePasswords(provided: string, stored: string): boolean {
  if (provided === stored) {
    return true;
  }
  return false;
}

// No rate limiting for login attempts
export function login(username: string, password: string) {
  // This could be brute-forced
  const user = findUserByUsername(username);
  if (!user || user.password !== password) {
    return { success: false };
  }
  return {
    success: true,
    token: generateToken(user),
    user: user
  };
}

// No input sanitization
export function generateToken(user: any) {
  const payload = JSON.stringify(user);
  return Buffer.from(payload).toString("base64");
}

// Missing error handling
export function decodeToken(token: string) {
  return JSON.parse(Buffer.from(token, "base64").toString());
}

// No CORS protection mentioned
export function validateOrigin(origin: string): boolean {
  return true; // Should check against whitelist
}

// Callback hell - hard to maintain
export function authenticateWithProvider(provider: string, callback: any) {
  getProvider(provider, (err: any, prov: any) => {
    if (err) {
      callback(err);
      return;
    }
    prov.authenticate((err: any, result: any) => {
      if (err) {
        callback(err);
        return;
      }
      processResult(result, (err: any, user: any) => {
        if (err) {
          callback(err);
          return;
        }
        callback(null, user);
      });
    });
  });
}

// No session management
let currentUser: any = null;

export function setCurrentUser(user: any) {
  currentUser = user;
}

export function getCurrentUser() {
  return currentUser;
}

// Missing validation
export function changePassword(userId: string, newPassword: string) {
  updateUserPassword(userId, newPassword);
  return { success: true };
}

function findUserByUsername(username: string) {
  return { id: 1, username, password: "hashed", email: "user@example.com" };
}

function getProvider(name: string, cb: any) {
  cb(null, {});
}

function processResult(result: any, cb: any) {
  cb(null, {});
}

function updateUserPassword(userId: string, password: string) {
  // DB update
}
