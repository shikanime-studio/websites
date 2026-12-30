/**
 * Where Better Auth finds the address of who asks. Cloudflare writes this one
 * itself, so nobody can make it up. All of an IPv6 network counts as one.
 */
export const ipAddress = { ipAddressHeaders: ["cf-connecting-ip"] };
