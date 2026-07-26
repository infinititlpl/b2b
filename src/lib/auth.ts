import { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: "Manager Access",
      credentials: {
        email: { label: "Email", type: "email" },
        passphrase: { label: "Passphrase", type: "password" },
      },
      async authorize(credentials) {
        const validEmail = process.env.MANAGER_EMAIL || "manager@infinititradelog.com";
        const validPass = process.env.ADMIN_PASSPHRASE || "YourSecureMasterPassword2026";

        if (
          credentials?.email === validEmail &&
          credentials?.passphrase === validPass
        ) {
          return { id: "1", name: "Manager", email: validEmail };
        }
        return null;
      },
    }),
  ],
  pages: {
    signIn: "/login",
  },
  session: { strategy: "jwt" },
  secret: process.env.NEXTAUTH_SECRET || "32-character-random-secret-key-change-this",
};
