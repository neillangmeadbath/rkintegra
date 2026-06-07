import { ClerkProvider, SignIn, SignUp, Show, useClerk, useUser } from '@clerk/react';
import { publishableKeyFromHost } from '@clerk/react/internal';
import { shadcn } from '@clerk/themes';
import { Switch, Route, useLocation, Router as WouterRouter, Redirect } from 'wouter';
import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";

import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import { Layout } from "@/components/layout";

// Pages
import Dashboard from "@/pages/dashboard";
import Receipts from "@/pages/receipts/index";
import NewReceipt from "@/pages/receipts/new";
import ExpenseReports from "@/pages/expense-reports/index";
import NewExpenseReport from "@/pages/expense-reports/new";
import ExpenseReportDetail from "@/pages/expense-reports/detail";
import TravelRequests from "@/pages/travel-requests/index";
import NewTravelRequest from "@/pages/travel-requests/new";
import TravelRequestDetail from "@/pages/travel-requests/detail";
import Allowances from "@/pages/allowances/index";
import Reports from "@/pages/reports/index";
import Approvals from "@/pages/approvals/index";
import Admin from "@/pages/admin/index";
import Audit from "@/pages/audit/index";

const queryClient = new QueryClient();

const clerkPubKey = publishableKeyFromHost(
  window.location.hostname,
  import.meta.env.VITE_CLERK_PUBLISHABLE_KEY,
);
const clerkProxyUrl = import.meta.env.VITE_CLERK_PROXY_URL;
const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

function stripBase(path: string): string {
  return basePath && path.startsWith(basePath) ? path.slice(basePath.length) || "/" : path;
}

if (!clerkPubKey) {
  throw new Error('Missing VITE_CLERK_PUBLISHABLE_KEY in .env file');
}

const clerkAppearance = {
  theme: shadcn,
  cssLayerName: "clerk",
  options: {
    logoPlacement: "inside" as const,
    logoLinkUrl: basePath || "/",
    logoImageUrl: `${window.location.origin}${basePath}/logo.svg`,
  },
  variables: {
    colorPrimary: "hsl(222 47% 25%)",
    colorForeground: "hsl(222 47% 11%)",
    colorMutedForeground: "hsl(215 16% 47%)",
    colorDanger: "hsl(0 84% 60%)",
    colorBackground: "hsl(0 0% 100%)",
    colorInput: "hsl(0 0% 100%)",
    colorInputForeground: "hsl(222 47% 11%)",
    colorNeutral: "hsl(214 32% 91%)",
    fontFamily: "'Inter', sans-serif",
    borderRadius: "0.5rem",
  },
  elements: {
    rootBox: "w-full flex justify-center",
    cardBox: "bg-white rounded-2xl w-[440px] max-w-full overflow-hidden shadow-lg border border-slate-100",
    card: "!shadow-none !border-0 !bg-transparent !rounded-none",
    footer: "!shadow-none !border-0 !bg-transparent !rounded-none",
    headerTitle: "text-2xl font-bold text-slate-900 tracking-tight",
    headerSubtitle: "text-sm text-slate-500",
    socialButtonsBlockButtonText: "font-medium text-slate-700",
    formFieldLabel: "text-sm font-medium text-slate-700",
    footerActionLink: "text-slate-900 font-semibold hover:text-slate-800",
    footerActionText: "text-slate-500",
    dividerText: "text-slate-400 text-xs font-medium uppercase tracking-wider",
    identityPreviewEditButton: "text-slate-500 hover:text-slate-700",
    formFieldSuccessText: "text-green-600 text-sm",
    alertText: "text-sm",
    logoBox: "h-12 flex items-center justify-center mb-4",
    logoImage: "h-10 object-contain",
    socialButtonsBlockButton: "border border-slate-200 hover:bg-slate-50",
    formButtonPrimary: "bg-slate-800 hover:bg-slate-900 text-white font-medium py-2 rounded-md",
    formFieldInput: "border-slate-200 focus:border-slate-400 focus:ring-slate-400 rounded-md",
    footerAction: "mt-6 text-sm text-center",
    dividerLine: "bg-slate-200",
    alert: "bg-red-50 border border-red-100 rounded-md p-3",
    otpCodeFieldInput: "border-slate-200 rounded-md text-lg",
    formFieldRow: "mb-4",
    main: "flex flex-col gap-4",
  },
};

function SignInPage() {
  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-slate-50 px-4">
      <SignIn routing="path" path={`${basePath}/sign-in`} signUpUrl={`${basePath}/sign-up`} />
    </div>
  );
}

function SignUpPage() {
  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-slate-50 px-4">
      <SignUp routing="path" path={`${basePath}/sign-up`} signInUrl={`${basePath}/sign-in`} />
      <p className="mt-6 text-sm text-slate-500 text-center max-w-md">
        Note: Registration is restricted to @bsh-infraconsult.com email addresses.
      </p>
    </div>
  );
}

function ClerkQueryClientCacheInvalidator() {
  const { addListener } = useClerk();
  const queryClient = useQueryClient();
  const prevUserIdRef = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    const unsubscribe = addListener(({ user }) => {
      const userId = user?.id ?? null;
      if (
        prevUserIdRef.current !== undefined &&
        prevUserIdRef.current !== userId
      ) {
        queryClient.clear();
      }
      prevUserIdRef.current = userId;
    });
    return unsubscribe;
  }, [addListener, queryClient]);

  return null;
}

function HomeRedirect() {
  return (
    <>
      <Show when="signed-in">
        <Redirect to="/dashboard" />
      </Show>
      <Show when="signed-out">
        <div className="min-h-screen flex flex-col bg-slate-50">
          <header className="h-20 border-b border-slate-200 bg-white flex items-center px-8 justify-between">
            <img src={`${basePath}/logo.svg`} alt="BSH Logo" className="h-10" />
            <div className="flex gap-4">
              <a href={`${basePath}/sign-in`} className="text-sm font-medium text-slate-600 hover:text-slate-900 px-4 py-2">Log in</a>
              <a href={`${basePath}/sign-up`} className="text-sm font-medium bg-slate-900 text-white hover:bg-slate-800 px-4 py-2 rounded-md">Register</a>
            </div>
          </header>
          <main className="flex-1 flex flex-col items-center justify-center text-center px-4">
            <h1 className="text-5xl font-bold tracking-tight text-slate-900 max-w-3xl">Corporate Travel Expense Management</h1>
            <p className="mt-6 text-lg text-slate-600 max-w-2xl mx-auto">
              A precise, trustworthy, and polished platform for BSH Infraconsult employees to capture receipts, submit expense reports, and track reimbursements.
            </p>
            <div className="mt-10">
              <a href={`${basePath}/sign-up`} className="text-base font-medium bg-slate-900 text-white hover:bg-slate-800 px-8 py-3 rounded-md">Get Started</a>
            </div>
          </main>
        </div>
      </Show>
    </>
  );
}

function ProtectedRoute({ component: Component }: { component: React.ComponentType }) {
  return (
    <>
      <Show when="signed-in">
        <Layout>
          <Component />
        </Layout>
      </Show>
      <Show when="signed-out">
        <Redirect to="/" />
      </Show>
    </>
  );
}

function ClerkProviderWithRoutes() {
  const [, setLocation] = useLocation();

  return (
    <ClerkProvider
      publishableKey={clerkPubKey}
      proxyUrl={clerkProxyUrl}
      appearance={clerkAppearance}
      signInUrl={`${basePath}/sign-in`}
      signUpUrl={`${basePath}/sign-up`}
      localization={{
        signIn: { start: { title: "Sign in", subtitle: "Access your BSH account" } },
        signUp: { start: { title: "Register", subtitle: "Join BSH Travel Expenses" } },
      }}
      routerPush={(to) => setLocation(stripBase(to))}
      routerReplace={(to) => setLocation(stripBase(to), { replace: true })}
    >
      <QueryClientProvider client={queryClient}>
        <ClerkQueryClientCacheInvalidator />
        <Switch>
          <Route path="/" component={HomeRedirect} />
          <Route path="/sign-in/*?" component={SignInPage} />
          <Route path="/sign-up/*?" component={SignUpPage} />
          
          <Route path="/dashboard"><ProtectedRoute component={Dashboard} /></Route>
          <Route path="/receipts/new"><ProtectedRoute component={NewReceipt} /></Route>
          <Route path="/receipts"><ProtectedRoute component={Receipts} /></Route>
          <Route path="/expense-reports/new"><ProtectedRoute component={NewExpenseReport} /></Route>
          <Route path="/expense-reports/:id"><ProtectedRoute component={ExpenseReportDetail} /></Route>
          <Route path="/expense-reports"><ProtectedRoute component={ExpenseReports} /></Route>
          <Route path="/travel-requests/new"><ProtectedRoute component={NewTravelRequest} /></Route>
          <Route path="/travel-requests/:id"><ProtectedRoute component={TravelRequestDetail} /></Route>
          <Route path="/travel-requests"><ProtectedRoute component={TravelRequests} /></Route>
          <Route path="/allowances"><ProtectedRoute component={Allowances} /></Route>
          <Route path="/reports"><ProtectedRoute component={Reports} /></Route>
          <Route path="/approvals"><ProtectedRoute component={Approvals} /></Route>
          <Route path="/admin"><ProtectedRoute component={Admin} /></Route>
          <Route path="/audit"><ProtectedRoute component={Audit} /></Route>

          <Route component={NotFound} />
        </Switch>
      </QueryClientProvider>
    </ClerkProvider>
  );
}

export default function App() {
  return (
    <TooltipProvider>
      <WouterRouter base={basePath}>
        <ClerkProviderWithRoutes />
      </WouterRouter>
      <Toaster />
    </TooltipProvider>
  );
}
