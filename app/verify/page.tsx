import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { safeNext } from "@/lib/auth";
import { mailOn } from "@/lib/mail";
import { requireUser } from "@/lib/session";
import { confirm, resend } from "@/app/account/email-actions";

export const metadata: Metadata = { title: "Confirm your email", referrer: "no-referrer" };
const ERRORS: Record<string, string> = {
  send: "We couldn't send the email. Try again in a few minutes.",
  wait: "You've asked for several emails. Wait an hour and try again.",
  link: "That link has expired, was already used or belongs to another account. Send yourself a new one.",
};

export default async function Verify({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const next = safeNext(sp.next);
  const here = `/verify?${sp.token ? `token=${encodeURIComponent(sp.token)}&` : ""}next=${encodeURIComponent(next)}`;
  const user = await requireUser(here);
  if (user.verified) redirect(next);
  return (
    <>
      <section className="band hero"><h1>Confirm your email</h1><p className="lead">{user.email}</p></section>
      <section className="band">
        {sp.error && ERRORS[sp.error] && <p role="alert" className="alert">{ERRORS[sp.error]}</p>}
        {sp.token ? <form action={confirm}><input type="hidden" name="token" value={sp.token} /><input type="hidden" name="next" value={next} /><button>Confirm this email</button></form>
          : <>
            {!mailOn() && <p role="status" className="alert">Emails aren&rsquo;t switched on yet, so nothing was sent. The link is printed in the terminal running the app.</p>}
            <p className="lead">{sp.error || !mailOn() ? "You need a confirmed email" : "We sent you a link. Open it"} to post homes, see contacts and match with flatmates.{mailOn() && " It might be in your spam folder."}</p>
            {sp.sent && mailOn() && <p role="status"><b>Sent.</b> The newest link is the one that works.</p>}
            <form action={resend}><input type="hidden" name="next" value={next} /><button>Send it again</button></form>
          </>}
      </section>
    </>
  );
}
