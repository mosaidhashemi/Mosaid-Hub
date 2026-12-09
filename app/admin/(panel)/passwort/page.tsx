import { PasswordForm } from "@/components/admin/PasswordForm";

export default function PasswordPage() {
  return (
    <div className="mx-auto flex max-w-md flex-col gap-4">
      <h1 className="text-2xl font-bold">Passwort ändern</h1>
      <p className="text-sm text-muted">Wähle ein neues Passwort mit mindestens 10 Zeichen.</p>
      <PasswordForm />
    </div>
  );
}
