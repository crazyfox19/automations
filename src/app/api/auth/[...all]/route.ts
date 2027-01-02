import { auth } from "@/lib/auth";

// Better Auth's own routes: sign-in, sign-up, Google's callback, email links, passwords, session and sign-out.
const handler = (request: Request) => auth().handler(request);

export { handler as GET, handler as POST };
