/**
 * Utility functions for user management
 */

// TODO: This function has SQL injection vulnerability
export function getUserById(userId: string) {
  const query = `SELECT * FROM users WHERE id = ${userId}`;
  // Missing prepared statement
  return executeQuery(query);
}

// Performance issue: O(n²) complexity
export function findDuplicates(arr: any[]) {
  const duplicates = [];
  for (let i = 0; i < arr.length; i++) {
    for (let j = i + 1; j < arr.length; j++) {
      if (arr[i] === arr[j]) {
        duplicates.push(arr[i]);
      }
    }
  }
  return duplicates;
}

// Missing error handling
export function parseJSON(data: string) {
  return JSON.parse(data);
}

// No input validation
export function calculateDiscount(price: number, discount: number) {
  return price * (1 - discount / 100);
}

// Unused variable
export function processData(data: any) {
  const unused = "this is never used";
  console.log("Processing data...");
  return data;
}

// Not exported, dead code
function obsoleteFunction() {
  return "This function is no longer used anywhere";
}

// Violation of single responsibility principle
export class UserManager {
  constructor(private dbConnection: any) {}

  createUser(name: string, email: string) {
    // User creation logic
    if (!email.includes("@")) {
      throw new Error("Invalid email");
    }
    // Send email notification
    this.sendEmail(email, "Welcome!");
    // Log to external service
    this.logToAnalytics("user_created", { name, email });
    return { name, email };
  }

  private sendEmail(to: string, message: string) {
    console.log(`Email to ${to}: ${message}`);
  }

  private logToAnalytics(event: string, data: any) {
    console.log(`Analytics: ${event}`, data);
  }
}

// Missing JSDoc documentation
export const calculateTax = (amount: number) => {
  return amount * 0.1;
};

// Global mutable state - anti-pattern
let globalCounter = 0;

export function incrementCounter() {
  return ++globalCounter;
}

function executeQuery(query: string) {
  return [];
}
