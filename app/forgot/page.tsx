import { forgot } from "@/app/account/email-actions";
import { mailOn } from "@/lib/mail";

export default async function Forgot({ searchParams }: { searchParams: Promise<{ sent?: string; error?: string }> }) {
  const { sent, error } = await searchParams;
  return (
    <>
      <section className="band hero"><h1>Reset your password</h1></section>
      <section className="band">
        {error && <p role="alert" className="alert">Enter a valid email address.</p>}
        {sent && !mailOn() ? <p role="status" className="alert">Emails aren&rsquo;t switched on yet, so nothing was sent. If that email has an account, the link is printed in the terminal running the app.</p>
          : sent ? <p role="status" className="lead">If that email has an account, a reset link is on its way. It works for one hour. Check your spam folder too.</p>
          : <form action={forgot} className="quiz"><label className="wide">Email<input name="email" type="email" required maxLength={200} autoComplete="email" /></label><button>Send reset link</button></form>}
      </section>
    </>
  );
}
