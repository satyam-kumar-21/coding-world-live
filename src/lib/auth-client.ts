"use client";

import { createAuthClient } from "better-auth/react";
import {
  emailOTPClient,
  inferAdditionalFields,
} from "better-auth/client/plugins";
import type { getAuth } from "@/lib/auth";

export const authClient = createAuthClient({
  plugins: [emailOTPClient(), inferAdditionalFields<ReturnType<typeof getAuth>>()],
});
