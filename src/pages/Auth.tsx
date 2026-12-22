/** Sign in, sign up, email verification, password reset and team invitations. */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { CircleCheck } from "lucide-react";
import { deriveAuthKey, MIN_PASSWORD_LENGTH, passwordProblem } from "../../shared/kdf";
import { formatPlanPrice, type Plan } from "../../shared/plans";
import { api, errorMessage } from "../lib/api";
import { enquiryPath, isPaidPlanKey, planFromNext } from "../lib/plan-links";
import { Link, navigate, useLocation } from "../lib/router";
import { useSession, type Me } from "../lib/session";
import Logo from "../ui/Logo";
import ThemeButton from "../ui/ThemeButton";
import { Notice, PageLoading, Spinner, TextField, useToast } from "../ui/kit";

/** Only same-site paths may be used as a redirect target. */
export const safeNext = (value: string | null, fallback = "/app") => (value && /^\/(?![/\\])/.test(value) ? value : fallback);

function AuthShell({ title, subtitle, children, footer }: { title: string; subtitle?: ReactNode; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="container-page flex items-center justify-between py-4">
        <Link to="/" aria-label="MarqClean AI home"><Logo /></Link>
        <ThemeButton />
      </header>
      <main id="main-content" className="grid flex-1 place-items-start justify-center px-4 pb-16 pt-6 sm:place-items-center">
        <div className="w-full max-w-md">
          <div className="card p-6 sm:p-8">
            <h1 className="text-2xl font-bold">{title}</h1>
            {subtitle ? <p className="mt-2 text-sm text-ink-3">{subtitle}</p> : null}
            <div className="mt-6">{children}</div>
          </div>
          {footer ? <p className="mt-4 text-center text-sm text-ink-3">{footer}</p> : null}
        </div>
      </main>
    </div>
  );
}

function Unavailable({ plan }: { plan?: Plan | null }) {
  return (
    <Notice tone="info" title="Accounts are not switched on yet">
      You can still use the <Link className="font-semibold text-link underline" to="/tools">free tools</Link>.{" "}
      {plan && isPaidPlanKey(plan.key) ? (
        <>To get the {plan.name} plan, <Link className="font-semibold text-link underline" to={enquiryPath(plan.key)}>send a plan request</Link>.</>
      ) : (
        <>To ask about a paid plan, see <Link className="font-semibold text-link underline" to="/pricing">pricing</Link>.</>
      )}
    </Notice>
  );
}

/** Reminds the visitor which plan they picked before creating or using an account. */
function ChosenPlan({ plan, payments }: { plan: Plan; payments: boolean }) {
  return (
    <div className="mb-5 rounded-md border border-accent/40 bg-accent-tint p-4 text-sm">
      <p className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-semibold">{plan.name} plan, {formatPlanPrice(plan.priceCents)} a month</span>
        <Link className="text-link underline" to="/pricing">Change plan</Link>
      </p>
      <p className="mt-1 text-ink-2">
        {payments
          ? "Nothing is charged now. After this step you confirm payment on PayFast."
          : "Nothing is charged now. Card payments are being set up, so you can request activation after this step."}
      </p>
    </div>
  );
}

/** Sends signed-in visitors on; renders children otherwise. */
function GuestOnly({ next, children }: { next: string; children: ReactNode }) {
  const { user, loading } = useSession();
  const skip = useRef(false);
  useEffect(() => {
    if (!loading && user && !skip.current) navigate(next, { replace: true });
    if (!loading && !user) skip.current = true;
  }, [loading, user, next]);
  if (loading) return <PageLoading />;
  return <>{children}</>;
}

export function LoginPage() {
  const { search } = useLocation();
  const next = safeNext(new URLSearchParams(search).get("next"));
  const plan = planFromNext(next);
  const { setMe, backend, me } = useSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [state, setState] = useState<{ busy?: boolean; error?: string }>({});

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setState({ busy: true });
    try {
      const key = await deriveAuthKey(password, email);
      setMe(await api<Me>("/auth/login", { method: "POST", body: { email, key } }));
      navigate(next, { replace: true });
    } catch (e) {
      setState({ error: errorMessage(e) });
    }
  };

  return (
    <GuestOnly next={next}>
      <AuthShell
        title="Sign in"
        subtitle={plan ? `Sign in to continue with the ${plan.name} plan.` : "Welcome back. Your dashboard is one step away."}
        footer={<>New to MarqClean AI? <Link className="font-semibold text-link" to={`/signup${search}`}>Create a free account</Link></>}
      >
        {!backend ? <Unavailable plan={plan} /> : (
          <form className="space-y-4" onSubmit={submit}>
            {plan ? <ChosenPlan plan={plan} payments={Boolean(me?.config?.payments)} /> : null}
            <TextField label="Email address" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
            <div>
              <TextField label="Password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
              <p className="mt-2 text-right text-sm"><Link className="text-link" to="/forgot-password">Forgot your password?</Link></p>
            </div>
            {state.error ? <Notice tone="error">{state.error}</Notice> : null}
            <button type="submit" className="btn btn-primary w-full" disabled={state.busy}>{state.busy ? <Spinner label="Signing in" /> : "Sign in"}</button>
          </form>
        )}
      </AuthShell>
    </GuestOnly>
  );
}

export function SignupPage() {
  const { search } = useLocation();
  const params = new URLSearchParams(search);
  const next = safeNext(params.get("next"));
  const plan = planFromNext(next);
  const { setMe, backend, me } = useSession();
  const [form, setForm] = useState({ name: "", businessName: "", email: "", password: "" });
  const [agreed, setAgreed] = useState(false);
  const [state, setState] = useState<{ busy?: boolean; error?: string; devLink?: string }>({});
  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const weak = form.password ? passwordProblem(form.password, form.email) : null;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const problem = passwordProblem(form.password, form.email);
    if (problem) return setState({ error: problem });
    setState({ busy: true });
    try {
      const key = await deriveAuthKey(form.password, form.email);
      const me = await api<Me>("/auth/signup", { method: "POST", body: { name: form.name, businessName: form.businessName, email: form.email, key } });
      setMe(me);
      if (me.devLink) setState({ devLink: me.devLink });
      else navigate(next, { replace: true });
    } catch (e) {
      setState({ error: errorMessage(e) });
    }
  };

  if (state.devLink) {
    return (
      <AuthShell title="Account created">
        <Notice tone="success">Development mode: <a className="underline" href={state.devLink}>verify your email</a>.</Notice>
        <button type="button" className="btn btn-primary mt-4 w-full" onClick={() => navigate(next)}>Continue</button>
      </AuthShell>
    );
  }

  return (
    <GuestOnly next={next}>
      <AuthShell
        title={plan ? "Create your account" : "Create your free account"}
        subtitle={plan ? "You start on Free and move to your plan once payment is confirmed." : "No card needed. Upgrade only when you need more."}
        footer={<>Already have an account? <Link className="font-semibold text-link" to={`/login${search}`}>Sign in</Link></>}
      >
        {!backend ? <Unavailable plan={plan} /> : (
          <form className="space-y-4" onSubmit={submit}>
            {plan ? <ChosenPlan plan={plan} payments={Boolean(me?.config?.payments)} /> : null}
            <TextField label="Your name" autoComplete="name" required maxLength={80} value={form.name} onChange={set("name")} />
            <TextField label="Business name" autoComplete="organization" maxLength={120} help="Optional. You can change it later." value={form.businessName} onChange={set("businessName")} />
            <TextField label="Work email" type="email" autoComplete="username" required value={form.email} onChange={set("email")} />
            <TextField label="Password" type="password" autoComplete="new-password" required minLength={MIN_PASSWORD_LENGTH} help={`At least ${MIN_PASSWORD_LENGTH} characters.`} error={weak ?? undefined} value={form.password} onChange={set("password")} />
            <label className="flex items-start gap-2 text-sm text-ink-2">
              <input type="checkbox" className="mt-1" required checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
              <span>I agree to the <a className="text-link underline" href="/terms" target="_blank" rel="noreferrer">Terms</a> and have read the <a className="text-link underline" href="/privacy" target="_blank" rel="noreferrer">Privacy Policy</a>.</span>
            </label>
            {state.error ? <Notice tone="error">{state.error}</Notice> : null}
            <button type="submit" className="btn btn-primary w-full" disabled={state.busy}>{state.busy ? <Spinner label="Creating your account" /> : plan ? "Create account and continue" : "Create free account"}</button>
          </form>
        )}
      </AuthShell>
    </GuestOnly>
  );
}

export function ForgotPage() {
  const { backend } = useSession();
  const [email, setEmail] = useState("");
  const [state, setState] = useState<{ busy?: boolean; error?: string; done?: { sent: boolean; devLink?: string } }>({});
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setState({ busy: true });
    try {
      setState({ done: await api<{ sent: boolean; devLink?: string }>("/auth/forgot", { method: "POST", body: { email } }) });
    } catch (e) {
      setState({ error: errorMessage(e) });
    }
  };
  return (
    <AuthShell title="Reset your password" subtitle="We will email you a link that works for one hour." footer={<Link className="text-link" to="/login">Back to sign in</Link>}>
      {!backend ? <Unavailable /> : state.done ? (
        <>
          {state.done.sent ? <Notice tone="success">If an account exists for {email}, a reset link is on its way.</Notice> : (
            <Notice tone="warning">Email delivery is not set up yet. Contact support to reset your password.</Notice>
          )}
          {state.done.devLink ? <p className="mt-3 text-sm"><a className="text-link underline" href={state.done.devLink}>Development reset link</a></p> : null}
        </>
      ) : (
        <form className="space-y-4" onSubmit={submit}>
          <TextField label="Email address" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
          {state.error ? <Notice tone="error">{state.error}</Notice> : null}
          <button type="submit" className="btn btn-primary w-full" disabled={state.busy}>{state.busy ? <Spinner label="Sending" /> : "Send reset link"}</button>
        </form>
      )}
    </AuthShell>
  );
}

export function ResetPage() {
  const { search } = useLocation();
  const token = new URLSearchParams(search).get("token") ?? "";
  const { refresh, backend } = useSession();
  const [email, setEmail] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [state, setState] = useState<{ busy?: boolean; error?: string; done?: boolean }>({});

  useEffect(() => {
    api<{ email: string }>("/auth/reset/check", { method: "POST", body: { token } })
      .then((r) => setEmail(r.email))
      .catch((e) => setState({ error: errorMessage(e) }));
  }, [token]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const problem = passwordProblem(password, email ?? "");
    if (problem) return setState({ error: problem });
    setState({ busy: true });
    try {
      const key = await deriveAuthKey(password, email!);
      await api("/auth/reset", { method: "POST", body: { token, key } });
      await refresh();
      setState({ done: true });
    } catch (e) {
      setState({ error: errorMessage(e) });
    }
  };

  return (
    <AuthShell title="Choose a new password" subtitle={email ? `For ${email}` : undefined}>
      {!backend ? <Unavailable /> : state.done ? (
        <>
          <Notice tone="success">Your password has been changed. Other sessions were signed out.</Notice>
          <Link className="btn btn-primary mt-4 w-full" to="/login">Sign in</Link>
        </>
      ) : email ? (
        <form className="space-y-4" onSubmit={submit}>
          <input type="email" autoComplete="username" value={email} readOnly className="hidden" />
          <TextField label="New password" type="password" autoComplete="new-password" required minLength={MIN_PASSWORD_LENGTH} help={`At least ${MIN_PASSWORD_LENGTH} characters.`} value={password} onChange={(e) => setPassword(e.target.value)} />
          {state.error ? <Notice tone="error">{state.error}</Notice> : null}
          <button type="submit" className="btn btn-primary w-full" disabled={state.busy}>{state.busy ? <Spinner label="Saving" /> : "Save password"}</button>
        </form>
      ) : state.error ? (
        <>
          <Notice tone="error">{state.error}</Notice>
          <Link className="btn btn-secondary mt-4 w-full" to="/forgot-password">Request a new link</Link>
        </>
      ) : <PageLoading />}
    </AuthShell>
  );
}

export function VerifyPage() {
  const { search } = useLocation();
  const token = new URLSearchParams(search).get("token") ?? "";
  const { refresh, user } = useSession();
  const [state, setState] = useState<{ done?: boolean; error?: string }>({});
  const sent = useRef(false);

  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    api("/auth/verify", { method: "POST", body: { token } })
      .then(async () => {
        setState({ done: true });
        await refresh();
      })
      .catch((e) => setState({ error: errorMessage(e) }));
  }, [token, refresh]);

  return (
    <AuthShell title="Email verification">
      {state.done ? (
        <div className="flex flex-col items-center gap-3 text-center">
          <CircleCheck className="h-10 w-10 text-success" aria-hidden="true" />
          <p>Your email address is confirmed.</p>
          <Link className="btn btn-primary" to={user ? "/app" : "/login"}>{user ? "Go to dashboard" : "Sign in"}</Link>
        </div>
      ) : state.error ? (
        <>
          <Notice tone="error">{state.error}</Notice>
          <Link className="btn btn-secondary mt-4 w-full" to={user ? "/app/settings" : "/login"}>{user ? "Send a new link from settings" : "Sign in to send a new link"}</Link>
        </>
      ) : <Spinner label="Confirming your email" />}
    </AuthShell>
  );
}

export function InvitePage({ token }: { token: string }) {
  const { user, loading, refresh, backend } = useSession();
  const toast = useToast();
  const [info, setInfo] = useState<{ org: string; email: string; role: string } | null>(null);
  const [state, setState] = useState<{ busy?: boolean; error?: string }>({});

  useEffect(() => {
    api<{ org: string; email: string; role: string }>("/invites/info", { method: "POST", body: { token } })
      .then(setInfo)
      .catch((e) => setState({ error: errorMessage(e) }));
  }, [token]);

  const accept = async () => {
    setState({ busy: true });
    try {
      await api("/invites/accept", { method: "POST", body: { token } });
      await refresh();
      toast(`You have joined ${info?.org}.`);
      navigate("/app", { replace: true });
    } catch (e) {
      setState({ error: errorMessage(e) });
    }
  };

  const here = `/invite/${token}`;
  return (
    <AuthShell title="Team invitation" subtitle={info ? <>You have been invited to join <strong>{info.org}</strong> as {info.role}.</> : undefined}>
      {!backend ? <Unavailable /> : loading || (!info && !state.error) ? <PageLoading /> : (
        <div className="space-y-4">
          {state.error ? <Notice tone="error">{state.error}</Notice> : null}
          {info && user ? (
            <button type="button" className="btn btn-primary w-full" onClick={() => void accept()} disabled={state.busy}>{state.busy ? <Spinner label="Joining" /> : "Accept invitation"}</button>
          ) : null}
          {info && !user ? (
            <>
              <p className="text-sm text-ink-3">Use {info.email} to continue.</p>
              <Link className="btn btn-primary w-full" to={`/signup?next=${encodeURIComponent(here)}`}>Create an account</Link>
              <Link className="btn btn-secondary w-full" to={`/login?next=${encodeURIComponent(here)}`}>Sign in</Link>
            </>
          ) : null}
        </div>
      )}
    </AuthShell>
  );
}
