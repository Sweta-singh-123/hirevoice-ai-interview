import type { DefaultSession } from "next-auth";

// Session/User/JWT are declared in @auth/core (next-auth just re-exports the
// types), so augmentation has to target @auth/core directly — augmenting
// "next-auth" / "next-auth/jwt" does not merge with the original interfaces.
declare module "@auth/core/types" {
  interface Session {
    user: {
      id: string;
      organizationId: string;
      roleId?: string;
      roleName?: string;
      permissions: string[];
    } & DefaultSession["user"];
  }

  interface User {
    organizationId?: string;
    roleId?: string;
    roleName?: string;
    permissions?: string[];
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    organizationId?: string;
    roleId?: string;
    roleName?: string;
    permissions?: string[];
  }
}
