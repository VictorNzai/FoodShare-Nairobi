import bcrypt from "bcryptjs";

// bcrypt keeps the existing donor and charity hashes ($2b$, cost 10) valid.
// New hashes use cost 12.
const COST = 12;

export const hashSecret = (value: string) => bcrypt.hash(value, COST);

export const verifySecret = (value: string, hash: string) => bcrypt.compare(value, hash);

// Compared against when the email is unknown, so a wrong email takes as long
// as a wrong password and does not reveal which accounts exist.
const DUMMY_HASH = "$2b$12$C6UzMDM.H6dfI/f/IKcEeO5L2YEPz0Ar9CLtPN02cVxH6Lg8w1Jle";
export const burnTime = (value: string) => bcrypt.compare(value, DUMMY_HASH);
