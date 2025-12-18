/**
 * Generate a random website key of 24 characters
 * Uses alphanumeric characters (a-z, A-Z, 0-9)
 */
export const generateWebsiteKey = () => {
  const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let key = '';
  
  for (let i = 0; i < 24; i++) {
    key += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  
  return key;
};

