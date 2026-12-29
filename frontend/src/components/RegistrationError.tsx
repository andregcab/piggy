export function RegistrationError({ retry }: { retry: () => void }) {
  return (
    <p className="text-sm text-muted-foreground">
      Couldn't check sign-up availability.{' '}
      <button
        type="button"
        onClick={() => retry()}
        className="cursor-pointer font-semibold text-foreground underline underline-offset-4"
      >
        Retry
      </button>
    </p>
  );
}
