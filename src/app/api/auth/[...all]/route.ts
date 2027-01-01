import { auth } from "@/lib/auth";

// Better Auth's own routes: sign-in, Google's callback, session and sign-out.
const handler = (request: Request) => auth().handler(request);

export { handler as GET, handler as POST };
