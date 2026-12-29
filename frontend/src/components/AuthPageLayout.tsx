import piggy from '@/assets/welcome.svg';

type AuthPageLayoutProps = {
  title: string;
  children: React.ReactNode;
  footer: React.ReactNode;
};

export function AuthPageLayout({ title, children, footer }: AuthPageLayoutProps) {
  return (
    <main
      id="main"
      className="flex min-h-svh items-center justify-center bg-[#fff8ef] px-4 py-8 text-foreground [--foreground:#392830] [--muted-foreground:#75626a] dark:bg-[#201b20] dark:[--foreground:#fff6ee] dark:[--muted-foreground:#cbbbc2]"
    >
      <div className="grid w-full max-w-[56rem] items-center justify-items-center gap-7 md:grid-cols-2 md:gap-12">
        <div className="text-center">
          <img
            src={piggy}
            alt=""
            width="340"
            height="220"
            className="mx-auto w-36 md:w-80"
          />
          <p className="mt-1 text-4xl font-extrabold tracking-[-0.04em] md:mt-4 md:text-6xl">
            Piggy
          </p>
          <p className="mt-2 text-base text-muted-foreground md:mt-4 md:text-lg">
            Your personal budget tracker.
          </p>
        </div>
        <section className="w-full max-w-[25rem] space-y-6 rounded-3xl border border-[#eadfd7] bg-card p-6 shadow-[0_8px_32px_rgba(70,33,24,0.055)] sm:p-9 dark:border-white/10 dark:bg-[#2c252c]">
          <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
          {children}
          {footer}
        </section>
      </div>
    </main>
  );
}
